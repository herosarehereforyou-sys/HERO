import { createClient } from '@/lib/supabase/server';

export async function getUserNotifications(userId: string, limit = 50) {
  const supabase = await createClient();
  const [{ data }, { count }] = await Promise.all([
    supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit),
    supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('is_read', false),
  ]);

  const notifications = data ?? [];
  const unreadCount = count ?? notifications.filter((n) => !n.is_read).length;
  return { notifications, unreadCount };
}
