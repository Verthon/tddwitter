export type GenErrorKind = 'fix' | 'stop';

export class GenError extends Error {
  readonly kind: GenErrorKind;

  constructor(kind: GenErrorKind, message: string) {
    super(message);
    this.kind = kind;
  }
}

export const fix = (message: string): GenError => new GenError('fix', message);

export const stop = (message: string): GenError =>
  new GenError('stop', message);

const distance = (a: string, b: string): number => {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0] as number;
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const current = row[j] as number;
      row[j] = Math.min(
        (row[j] as number) + 1,
        (row[j - 1] as number) + 1,
        previous + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      previous = current;
    }
  }
  return row[b.length] as number;
};

export const choices = (value: string, valid: string[]): string => {
  if (valid.length === 0) return 'there are none yet';
  const closest = [...valid].sort(
    (a, b) => distance(value, a) - distance(value, b) || a.localeCompare(b),
  )[0] as string;
  const hint =
    distance(value, closest) <= Math.max(2, Math.floor(closest.length / 3))
      ? `did you mean "${closest}"? `
      : '';
  return `${hint}valid: ${[...valid].sort().join(', ')}`;
};
