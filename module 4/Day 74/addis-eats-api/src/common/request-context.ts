import { AsyncLocalStorage } from 'node:async_hooks';

const requestIdStorage = new AsyncLocalStorage<string>();

export function runWithRequestId<T>(reqId: string, fn: () => T): T {
  return requestIdStorage.run(reqId, fn);
}

export function getRequestId(): string | undefined {
  return requestIdStorage.getStore();
}
