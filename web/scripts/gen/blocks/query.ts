import type { EndpointInfo } from '../contract.ts';
import {
  GenError,
  addArrayElement,
  addObjectProperty,
  ensureImport,
  hasTopLevelName,
} from '../edit.ts';
import { objectBody } from '../fixture.ts';

export type FileReader = (path: string) => string | undefined;
export type FileChanges = Map<string, string>;

const capitalize = (value: string): string =>
  value.charAt(0).toUpperCase() + value.slice(1);

export const planQuery = (
  slice: string,
  endpoint: EndpointInfo,
  read: FileReader,
): FileChanges => {
  if (!/^[a-z][A-Za-z]*(\/[a-z][A-Za-z]*)*$/.test(slice)) {
    throw new GenError(
      `slice "${slice}" must be a folder under src/, like "engagement" or "core/auth"`,
    );
  }
  if (endpoint.method !== 'GET') {
    throw new GenError(
      `"${endpoint.name}" is ${endpoint.method}; the query block reads data with GET only`,
    );
  }
  const { response } = endpoint;
  if (!response) {
    throw new GenError(
      `"${endpoint.name}" has no response schema in contract/src/endpoints.ts; add one first`,
    );
  }

  const ident = slice.split('/').at(-1) as string;
  const Ident = capitalize(ident);
  const name = endpoint.name;
  const Name = capitalize(name);
  const { params } = endpoint;
  const signature = params.map((param) => `${param}: string`).join(', ');
  const args = params.join(', ');
  const fetchName = `fetch${Name}`;
  const hookName = `use${Name}`;
  const builderName = `build${response.typeName}`;
  const queriesName = `${ident}Queries`;
  const handlersName = `create${Ident}Handlers`;

  const paths = {
    service: `src/${slice}/services/${ident}Service.ts`,
    queries: `src/${slice}/queries/${queriesName}.ts`,
    hook: `src/${slice}/hooks/${hookName}.ts`,
    builders: `src/${slice}/mocks/builders.ts`,
    handlers: `src/${slice}/mocks/${ident}Handlers.ts`,
    mockServer: 'src/integrations/mockServer.ts',
  };
  const changes: FileChanges = new Map();

  let service = read(paths.service) ?? '';
  if (service && hasTopLevelName(paths.service, service, fetchName)) {
    throw new GenError(`${paths.service}: \`${fetchName}\` already exists`);
  }
  service = ensureImport(
    paths.service,
    service,
    '@tddwitter/contract/endpoints',
    'endpoints',
  );
  service = ensureImport(
    paths.service,
    service,
    'src/api/apiFetch',
    'apiFetch',
  );
  if (params.length > 0) {
    service = ensureImport(
      paths.service,
      service,
      '@tddwitter/contract/http',
      'endpointPath',
    );
  }
  const url =
    params.length > 0
      ? `endpointPath(endpoints.${name}.path, { ${args} })`
      : `endpoints.${name}.path`;
  service = `${service.trimEnd()}

export const ${fetchName} = async (${signature}) =>
  endpoints.${name}.response.parse(
    await apiFetch(${url}, {
      method: endpoints.${name}.method,
    }),
  );
`;
  changes.set(paths.service, service);

  const keyParams = params.length > 0 ? `, ${args}` : '';
  const entry = `  ${name}: (${signature}) =>
    queryOptions({
      queryKey: [...${queriesName}.all(), '${name}'${keyParams}] as const,
      queryFn: () => ${fetchName}(${args}),
    })`;
  let queries = read(paths.queries);
  if (queries === undefined) {
    queries = `import { queryOptions } from '@tanstack/react-query';

export const ${queriesName} = {
  all: () => ['${ident}'] as const,
};
`;
  }
  queries = ensureImport(
    paths.queries,
    queries,
    '@tanstack/react-query',
    'queryOptions',
  );
  queries = ensureImport(
    paths.queries,
    queries,
    `../services/${ident}Service`,
    fetchName,
  );
  queries = addObjectProperty(paths.queries, queries, queriesName, name, entry);
  changes.set(paths.queries, queries);

  if (read(paths.hook) !== undefined) {
    throw new GenError(`${paths.hook} already exists`);
  }
  changes.set(
    paths.hook,
    `import { useQuery } from '@tanstack/react-query';
import { ${queriesName} } from '../queries/${queriesName}';

export const ${hookName} = (${signature}) =>
  useQuery(${queriesName}.${name}(${args}));
`,
  );

  let builders = read(paths.builders) ?? '';
  if (!builders || !hasTopLevelName(paths.builders, builders, builderName)) {
    builders = ensureImport(
      paths.builders,
      builders,
      `@tddwitter/contract/${response.module}`,
      response.typeName,
      'type',
    );
    builders = `${builders.trimEnd()}

export const ${builderName} = (
  overrides: Partial<${response.typeName}> = {},
): ${response.typeName} => ({
${objectBody(response.fixture)}
  ...overrides,
});
`;
    changes.set(paths.builders, builders);
  }

  const handlerLine = `  mockEndpoint(endpoints.${name}, ({ ok }) => ok(${builderName}()))`;
  const existingHandlers = read(paths.handlers);
  let handlers =
    existingHandlers ?? `export const ${handlersName} = () => [];\n`;
  handlers = ensureImport(
    paths.handlers,
    handlers,
    '@tddwitter/contract/endpoints',
    'endpoints',
  );
  handlers = ensureImport(
    paths.handlers,
    handlers,
    'src/integrations/mockEndpoint',
    'mockEndpoint',
  );
  handlers = ensureImport(paths.handlers, handlers, './builders', builderName);
  handlers = addArrayElement(
    paths.handlers,
    handlers,
    handlersName,
    handlerLine.trim(),
  );
  changes.set(paths.handlers, handlers);

  if (existingHandlers === undefined) {
    let mockServer = read(paths.mockServer);
    if (mockServer === undefined) {
      throw new GenError(`${paths.mockServer} not found`);
    }
    mockServer = ensureImport(
      paths.mockServer,
      mockServer,
      `src/${slice}/mocks/${ident}Handlers`,
      handlersName,
    );
    mockServer = addArrayElement(
      paths.mockServer,
      mockServer,
      'handlers',
      `...${handlersName}()`,
    );
    changes.set(paths.mockServer, mockServer);
  }

  return changes;
};
