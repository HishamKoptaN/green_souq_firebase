import { db, admin, now } from './db';
import { numericId } from './format';
import { storeNotification } from './supabase';

export const notifyUser = async (
  userId: string,
  data: Record<string, unknown>,
  title: string,
  body: string,
) => {
  const id = numericId();
  await db
    .collection('notifications')
    .doc(String(id))
    .set({
      id,
      userId,
      title,
      body,
      type: data.type,
      data,
      isRead: false,
      createdAt: now(),
    });

  await storeNotification({ userId, title, body, type: String(data.type ?? ''), data });

  const tokens = await db
    .collection('fcmTokens')
    .where('userId', '==', userId)
    .get();
  const messages = tokens.docs
    .map((doc: FirebaseFirestore.QueryDocumentSnapshot) => doc.data().token as string | undefined)
    .filter((token: string | undefined): token is string => Boolean(token))
    .map((token) => ({
      token,
      notification: { title, body },
      data: Object.fromEntries(
        Object.entries(data).map(([k, v]) => [k, String(v ?? '')]),
      ),
    }));

  if (messages.length) {
    await Promise.allSettled(
      messages.map((message: admin.messaging.Message) => admin.messaging().send(message)),
    );
  }
};
