const releases: Array<() => void> = [];

export const untilTestEnds = (): Promise<void> =>
  new Promise((resolve) => {
    releases.push(resolve);
  });

export const releaseHeldResponses = (): void => {
  for (const release of releases.splice(0)) {
    release();
  }
};
