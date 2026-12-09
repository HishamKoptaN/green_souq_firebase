import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL ?? '';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

/// عميل Supabase إداري (service role) لكتابة البيانات العلائقية.
/// يُفعَّل فقط عند تمرير SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY.
export const supabase =
  url && serviceKey ? createClient(url, serviceKey) : null;

export type StoredNotification = {
  userId: string;
  title: string;
  body: string;
  type?: string;
  data?: Record<string, unknown>;
};

/// يخزّن الإشعار في Supabase (notifications) بأسلوب best-effort
/// حتى لا يُفشل إرسال الـ push إذا تعطل المخزن.
export const storeNotification = async (
  notification: StoredNotification,
): Promise<void> => {
  if (!supabase) return;
  try {
    const { error } = await supabase.from('notifications').insert({
      user_id: notification.userId,
      title: notification.title,
      body: notification.body,
      type: notification.type ?? 'general',
      target_type: notification.data?.target_type ?? null,
      target_value: notification.data?.target_value ?? null,
    });
    if (error) console.error('supabase notification insert failed', error.message);
  } catch (error) {
    console.error('supabase notification insert failed', error);
  }
};
