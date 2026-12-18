import { createClient } from '@/lib/supabase/server';

export async function getUserNotifications(userId: string, limit = 50) {
  const supabase = await createClient();
  const { data } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  const notifications = data ?? [];
  const unreadCount = notifications.filter((n) => !n.is_read).length;
  return { notifications, unreadCount };
}
