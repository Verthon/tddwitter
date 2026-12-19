import type { Endpoint } from '@tddwitter/contract/http';

import { choices, fix, stop } from './errors.ts';
import { type ZodLike, defaultValue } from './fixture.ts';

export type ContractModule = {
  name: string;
  source: string;
  exports: Record<string, unknown>;
};

export type SchemaInfo = {
  module: string;
  typeName: string;
};

export type BuilderInfo = SchemaInfo & {
  fixture: Record<string, unknown>;
};

export type EndpointInfo = {
  name: string;
  method: Endpoint['method'];
  params: string[];
  query?: Record<string, string>;
  request?: SchemaInfo;
  response?: BuilderInfo & {
    fields: Record<string, string>;
    item?: BuilderInfo;
  };
};

const typeLabel = (schema: ZodLike): string => {
  const { def } = schema._zod;
  if (def.type === 'optional' || def.type === 'nullable') {
    return `${def.type} ${typeLabel(def.innerType)}`;
  }
  return def.type as string;
};

const fieldLabels = (schema: unknown): Record<string, string> => {
  const { def } = (schema as ZodLike)._zod;
  if (def.type !== 'object') return {};
  return Object.fromEntries(
    Object.entries(def.shape as Record<string, ZodLike>).map(([key, field]) => [
      key,
      typeLabel(field),
    ]),
  );
};

const builderInfo = (
  name: string,
  part: string,
  schema: unknown,
  modules: ContractModule[],
): BuilderInfo => {
  const info = describeSchema(name, part, schema, modules);
  const base = info.typeName.charAt(0).toLowerCase() + info.typeName.slice(1);
  const fixture = defaultValue(schema as never, base);
  if (
    typeof fixture !== 'object' ||
    fixture === null ||
    Array.isArray(fixture)
  ) {
    throw stop(`the ${part} of "${name}" is not an object schema`);
  }
  return { ...info, fixture: fixture as Record<string, unknown> };
};

const pathParams = (path: string): string[] =>
  [...path.matchAll(/:(\w+)/g)].map((match) => match[1] as string);

const describeSchema = (
  name: string,
  part: string,
  schema: unknown,
  modules: ContractModule[],
): SchemaInfo => {
  const owner = modules.flatMap((module) =>
    Object.entries(module.exports)
      .filter(([, value]) => value === schema)
      .map(([exportName]) => ({ module, exportName })),
  )[0];
  if (!owner || !owner.exportName.endsWith('Schema')) {
    throw fix(
      `the ${part} schema of "${name}" must be exported from a contract/src module as \`<name>Schema\``,
    );
  }
  const base = owner.exportName.slice(0, -'Schema'.length);
  const typeName = base.charAt(0).toUpperCase() + base.slice(1);
  if (!new RegExp(`export type ${typeName}\\b`).test(owner.module.source)) {
    throw fix(
      `contract/src/${owner.module.name}.ts must export \`type ${typeName} = z.infer<typeof ${owner.exportName}>\``,
    );
  }
  return { module: owner.module.name, typeName };
};

export const describeEndpoint = (
  name: string,
  endpoints: Record<string, Endpoint>,
  modules: ContractModule[],
): EndpointInfo => {
  const endpoint = endpoints[name];
  if (!endpoint) {
    throw fix(
      `no endpoint "${name}" in contract/src/endpoints.ts (${choices(name, Object.keys(endpoints))}). A new endpoint: add it there first, with its schemas.`,
    );
  }
  const info: EndpointInfo = {
    name,
    method: endpoint.method,
    params: pathParams(endpoint.path),
  };
  if (endpoint.query) {
    info.query = fieldLabels(endpoint.query);
  }
  if (endpoint.request) {
    info.request = describeSchema(name, 'request', endpoint.request, modules);
  }
  if (!endpoint.response) return info;

  const response = builderInfo(name, 'response', endpoint.response, modules);
  const fields = fieldLabels(endpoint.response);
  const items = (endpoint.response as unknown as ZodLike)._zod.def.shape?.items;
  let item: BuilderInfo | undefined;
  if (fields.items === 'array') {
    try {
      item = builderInfo(
        name,
        'items element',
        items._zod.def.element,
        modules,
      );
    } catch {
      item = undefined;
    }
  }
  return {
    ...info,
    response: { ...response, fields, ...(item ? { item } : {}) },
  };
};
