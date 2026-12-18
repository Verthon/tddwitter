const stores: Array<Map<unknown, unknown>> = [];

export const createMockStore = <K, V>(): Map<K, V> => {
  const store = new Map<K, V>();
  stores.push(store as Map<unknown, unknown>);
  return store;
};

export const resetMockStores = (): void => {
  for (const store of stores) {
    store.clear();
  }
};
