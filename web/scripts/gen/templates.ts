import type { NewFile, Project } from './command.ts';
import type { BuilderInfo, EndpointInfo, SchemaInfo } from './contract.ts';
import { fix } from './errors.ts';
import { objectBody } from './fixture.ts';

export const capitalize = (value: string): string =>
  value.charAt(0).toUpperCase() + value.slice(1);

export const sliceIdent = (slice: string): string => {
  if (!/^[a-z][A-Za-z]*(\/[a-z][A-Za-z]*)*$/.test(slice)) {
    throw fix(
      `slice "${slice}" must be a folder under src/ in camelCase, like "engagement" or "core/auth"`,
    );
  }
  return slice.split('/').at(-1) as string;
};

export const signature = (params: string[], extra: string[] = []): string =>
  [...params.map((param) => `${param}: string`), ...extra].join(', ');

export const typeImport = (schema: SchemaInfo): string =>
  `import type { ${schema.typeName} } from '@tddwitter/contract/${schema.module}';\n`;

export const keysFile = (slice: string): NewFile => {
  const name = `${sliceIdent(slice)}Keys`;
  return {
    path: `src/${slice}/queries/${name}.ts`,
    name,
    shared: true,
    content: `export const ${name} = {
  all: () => ['${sliceIdent(slice)}'] as const,
};
`,
  };
};

export const publicKeysFile = (slice: string): NewFile => {
  const name = `${sliceIdent(slice)}Keys`;
  return {
    path: `src/${slice}/public/${name}.ts`,
    name,
    shared: true,
    content: `export { ${name} } from '../queries/${name}';\n`,
  };
};

export const serviceFile = (
  slice: string,
  name: string,
  info: EndpointInfo,
  extra: { args?: string[]; options?: string } = {},
): NewFile => {
  const endpoint = `endpoints.${info.name}`;
  const hasParams = info.params.length > 0;
  const url = hasParams
    ? `endpointPath(${endpoint}.path, { ${info.params.join(', ')} })`
    : `${endpoint}.path`;
  const args = signature(info.params, [
    ...(extra.args ?? []),
    ...(info.request ? [`body: ${info.request.typeName}`] : []),
  ]);
  const call = `await apiFetch(${url}, { method: ${endpoint}.method${extra.options ?? ''}${info.request ? ', body' : ''} })`;
  return {
    path: `src/${slice}/services/${name}.ts`,
    name,
    content: `import { endpoints } from '@tddwitter/contract/endpoints';
${hasParams ? "import { endpointPath } from '@tddwitter/contract/http';\n" : ''}${info.request ? typeImport(info.request) : ''}import { apiFetch } from 'src/api/apiFetch';

export const ${name} = async (${args}) => ${
      info.response ? `${endpoint}.response.parse(${call})` : `{\n  ${call};\n}`
    };
`,
  };
};

const builderFile = (schema: BuilderInfo, project: Project) => {
  const name = `build${schema.typeName}`;
  const existing = project.findExport('src', name);
  return {
    path: existing ?? `src/integrations/mocks/${name}.ts`,
    name,
    shared: true as const,
    content: `${typeImport(schema)}
export const ${name} = (overrides: Partial<${schema.typeName}> = {}): ${schema.typeName} => ({
${objectBody(schema.fixture)}
  ...overrides,
});
`,
  };
};

export const mockFiles = (
  slice: string,
  info: EndpointInfo,
  project: Project,
  item?: BuilderInfo,
): NewFile[] => {
  const name = `create${capitalize(info.name)}Handler`;
  const { response } = info;
  const builders = response
    ? [response, ...(item ? [item] : [])].map((schema) =>
        builderFile(schema, project),
      )
    : [];
  const [body, element] = builders;
  const reply = !body
    ? '({ noContent }) => noContent()'
    : `({ ok }) => ok(${body.name}(${element ? `{ items: [${element.name}()] }` : ''}))`;
  const imports = builders.map(
    (builder) =>
      `import { ${builder.name} } from '${builder.path.replace(/\.tsx?$/, '')}';\n`,
  );
  return [
    ...builders,
    {
      path: `src/${slice}/mocks/${info.name}Handler.ts`,
      name,
      content: `import { endpoints } from '@tddwitter/contract/endpoints';
import { mockEndpoint } from 'src/integrations/mockEndpoint';
${imports.join('')}
export const ${name} = () => mockEndpoint(endpoints.${info.name}, ${reply});
`,
    },
  ];
};

export const registerTexts = (slice: string, project: Project): string[] => {
  const file = `src/${slice.split('/')[0]}/i18n/en.json`;
  return project.has(file)
    ? []
    : [
        `web/${file} does not exist yet. If the feature shows text, create it and register it by hand in three files in web/src/i18n: I18nProvider.tsx, useLocale.ts and useTranslation.ts. Without it t() does not know the keys.`,
      ];
};

export const registerHandler = (slice: string, endpoint: string): string =>
  `Register the mock by hand: add create${capitalize(endpoint)}Handler() (src/${slice}/mocks/${endpoint}Handler) to the handlers array in web/src/integrations/mockServer.ts. Without it every test that calls this endpoint fails.`;
