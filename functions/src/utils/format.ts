import { db, toMillis } from './db';

/** Trimmed string or empty string. */
export const text = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

/** Numeric value as text, for fields the app models read as strings. */
export const numberText = (value: unknown): string => {
  if (value === undefined || value === null || value === '') return '';
  const parsed = Number(value);
  return Number.isFinite(parsed) ? String(parsed) : '';
};

/** Number or null when the value is not numeric. */
export const numberOr = (
  value: unknown,
  fallback: number | null = null,
): number | null => {
  if (value === undefined || value === null || value === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

/** Numeric id that stays inside the JavaScript safe integer range. */
export const numericId = (): number =>
  Date.now() * 1000 + Math.floor(Math.random() * 1000);

/** ISO date string, the shape the Flutter models parse. */
export const dateText = (value: unknown): string => {
  if (value === undefined || value === null) return '';
  if (typeof value === 'string') return value;
  if (typeof (value as any).toDate === 'function') {
    return (value as any).toDate().toISOString();
  }
  if (typeof (value as any)._seconds === 'number') {
    return new Date((value as any)._seconds * 1000).toISOString();
  }
  return String(value);
};

export const metaOf = (total: number, page: number, perPage: number) => ({
  total,
  current_page: page,
  total_pages: Math.max(1, Math.ceil(total / perPage)),
  per_page: perPage,
  has_next_page: page * perPage < total,
  has_previous_page: page > 1,
});

export const slicePage = <T>(items: T[], page: number, perPage: number) =>
  items.slice((page - 1) * perPage, page * perPage);

/** Newest first, based on a Firestore timestamp field. */
export const byNewest = (
  a: FirebaseFirestore.DocumentData,
  b: FirebaseFirestore.DocumentData,
) => toMillis(b.createdAt) - toMillis(a.createdAt);

export const authorOf = (
  uid: string | undefined,
  data: FirebaseFirestore.DocumentData | undefined,
) => ({
  id: Number(data?.id ?? 0) || 0,
  type: data?.userType ?? 'farmer',
  name: data?.name ?? '',
  bio: data?.bio ?? '',
  avatar: data?.avatar ?? null,
  is_following: false,
});

/** Find a user document by its public numeric id. */
export const findUserByNumericId = async (id: number) => {
  const snap = await db
    .collection('users')
    .where('id', '==', id)
    .limit(1)
    .get();
  if (snap.empty) return null;
  return { uid: snap.docs[0].id, data: snap.docs[0].data() };
};

/** Public numeric id of the signed-in user. */
export const viewerNumericId = (
  profile: FirebaseFirestore.DocumentData | undefined,
): number => Number(profile?.id ?? 0) || 0;
