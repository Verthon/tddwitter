import type { Endpoint } from '@tddwitter/contract/http';

import { GenError } from './edit.ts';
import { defaultValue } from './fixture.ts';

export type ContractModule = {
  name: string;
  source: string;
  exports: Record<string, unknown>;
};

export type EndpointInfo = {
  name: string;
  method: Endpoint['method'];
  params: string[];
  response?: {
    module: string;
    typeName: string;
    fixture: Record<string, unknown>;
  };
};

const pathParams = (path: string): string[] =>
  [...path.matchAll(/:(\w+)/g)].map((match) => match[1] as string);

export const describeEndpoint = (
  name: string,
  endpoints: Record<string, Endpoint>,
  modules: ContractModule[],
): EndpointInfo => {
  const endpoint = endpoints[name];
  if (!endpoint) {
    throw new GenError(
      `no endpoint "${name}" in contract/src/endpoints.ts. Add it there first (method, path, response schema).`,
    );
  }
  const info: EndpointInfo = {
    name,
    method: endpoint.method,
    params: pathParams(endpoint.path),
  };
  if (!endpoint.response) return info;

  const owner = modules.flatMap((module) =>
    Object.entries(module.exports)
      .filter(([, value]) => value === endpoint.response)
      .map(([exportName]) => ({ module, exportName })),
  )[0];
  if (!owner || !owner.exportName.endsWith('Schema')) {
    throw new GenError(
      `the response schema of "${name}" must be exported from a contract/src module as \`<name>Schema\``,
    );
  }
  const base = owner.exportName.slice(0, -'Schema'.length);
  const typeName = base.charAt(0).toUpperCase() + base.slice(1);
  if (!new RegExp(`export type ${typeName}\\b`).test(owner.module.source)) {
    throw new GenError(
      `contract/src/${owner.module.name}.ts must export \`type ${typeName} = z.infer<typeof ${owner.exportName}>\``,
    );
  }
  const fixture = defaultValue(endpoint.response as never, base);
  if (
    typeof fixture !== 'object' ||
    fixture === null ||
    Array.isArray(fixture)
  ) {
    throw new GenError(`the response of "${name}" must be an object schema`);
  }
  return {
    ...info,
    response: {
      module: owner.module.name,
      typeName,
      fixture: fixture as Record<string, unknown>,
    },
  };
};
