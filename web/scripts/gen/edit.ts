import { parseSync } from 'oxc-parser';

type Node = { type: string; start: number; end: number; [key: string]: any };

export class GenError extends Error {}

const parse = (path: string, code: string): Node[] => {
  const result = parseSync(path, code);
  if (result.errors.length > 0) {
    throw new GenError(`${path} does not parse: ${result.errors[0]?.message}`);
  }
  return result.program.body as Node[];
};

const insertAt = (code: string, index: number, text: string): string =>
  code.slice(0, index) + text + code.slice(index);

const unwrap = (node: Node | null | undefined): Node | undefined => {
  if (!node) return undefined;
  if (node.type === 'TSAsExpression' || node.type === 'TSSatisfiesExpression') {
    return unwrap(node.expression);
  }
  return node;
};

const findConst = (body: Node[], name: string): Node | undefined => {
  for (const statement of body) {
    const declaration =
      statement.type === 'ExportNamedDeclaration'
        ? statement.declaration
        : statement;
    if (declaration?.type !== 'VariableDeclaration') continue;
    for (const declarator of declaration.declarations) {
      if (declarator.id?.type === 'Identifier' && declarator.id.name === name) {
        return declarator.init;
      }
    }
  }
  return undefined;
};

export const hasTopLevelName = (
  path: string,
  code: string,
  name: string,
): boolean => findConst(parse(path, code), name) !== undefined;

export const ensureImport = (
  path: string,
  code: string,
  source: string,
  name: string,
  kind: 'value' | 'type' = 'value',
): string => {
  const body = parse(path, code);
  const imports = body.filter((node) => node.type === 'ImportDeclaration');
  const existing = imports.find(
    (node) =>
      node.source.value === source &&
      (node.importKind ?? 'value') === kind &&
      node.specifiers.every(
        (specifier: Node) => specifier.type === 'ImportSpecifier',
      ),
  );
  if (existing) {
    const names = existing.specifiers.map(
      (specifier: Node) => specifier.local.name,
    );
    if (names.includes(name)) return code;
    const last = existing.specifiers.at(-1);
    return insertAt(code, last.end, `, ${name}`);
  }
  const line = `import ${kind === 'type' ? 'type ' : ''}{ ${name} } from '${source}';\n`;
  const lastImport = imports.at(-1);
  if (!lastImport) return line + (code.length > 0 ? '\n' : '') + code;
  return insertAt(code, lastImport.end, `\n${line.trimEnd()}`);
};

const appendElement = (
  code: string,
  container: Node,
  elements: Node[],
  text: string,
): string => {
  const last = elements.at(-1);
  if (!last) return insertAt(code, container.start + 1, `\n${text},\n`);
  return insertAt(code, last.end, `,\n${text}`);
};

export const addObjectProperty = (
  path: string,
  code: string,
  objectName: string,
  key: string,
  text: string,
): string => {
  const object = unwrap(findConst(parse(path, code), objectName));
  if (object?.type !== 'ObjectExpression') {
    throw new GenError(`${path} has no top-level object \`${objectName}\``);
  }
  const keys = object.properties.map((property: Node) => property.key?.name);
  if (keys.includes(key)) {
    throw new GenError(`${path}: \`${objectName}.${key}\` already exists`);
  }
  return appendElement(code, object, object.properties, text);
};

export const addArrayElement = (
  path: string,
  code: string,
  arrayName: string,
  text: string,
): string => {
  const init = unwrap(findConst(parse(path, code), arrayName));
  const array =
    init?.type === 'ArrowFunctionExpression' ? unwrap(init.body) : init;
  if (array?.type !== 'ArrayExpression') {
    throw new GenError(
      `${path} has no top-level array \`${arrayName}\` (or \`() => [...]\`)`,
    );
  }
  const present = array.elements.some(
    (element: Node | null) =>
      element !== null && code.slice(element.start, element.end) === text,
  );
  if (present) return code;
  return appendElement(code, array, array.elements, text);
};
