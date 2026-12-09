import { FieldValue } from 'firebase-admin/firestore';

export { admin, db } from './admin';

export const now = () => FieldValue.serverTimestamp();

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
