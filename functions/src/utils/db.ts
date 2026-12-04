import { admin } from './admin';

export { admin, db } from './admin';

export const now = () => admin.firestore.FieldValue.serverTimestamp();

export const toMillis = (value: unknown): number => {
  if (value && typeof (value as any).toMillis === 'function') {
    return (value as any).toMillis();
  }
  return Number(value ?? 0);
};

export const clean = <T extends Record<string, unknown>>(data: T) =>
  Object.fromEntries(
    Object.entries(data).filter(([, v]) => v !== undefined),
  ) as T;
