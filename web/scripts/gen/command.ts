import type { EndpointInfo } from './contract.ts';

export type NewFile = {
  path: string;
  name: string;
  content: string;
  shared?: true;
};

export type Project = {
  has: (path: string) => boolean;
  findExport: (dir: string, name: string) => string | undefined;
  findService: (endpoint: string, except?: string[]) => string | undefined;
  slicesWithKeys: () => string[];
  endpoint: (name: string) => Promise<EndpointInfo>;
};

export type Input = {
  args: string[];
  flags: Record<string, string[]>;
};

export type Output = {
  owner: string;
  endpoint: string;
  files: NewFile[];
  next: string[];
};

export type Command = {
  name: string;
  summary: string;
  args: string[];
  flags: Record<string, { value: string; help: string }>;
  examples: string[];
  useWhen: string;
  notFor: string[];
  create: (input: Input, project: Project) => Promise<Output>;
};
