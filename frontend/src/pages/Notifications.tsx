import { useAuth } from '@/contexts/AuthContext';
import DashboardLayout from '@/components/DashboardLayout';
import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Bell, Check } from 'lucide-react';

interface NotificationItem {
  _id: string;
  userId: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

const Notifications = () => {
  const { user, token } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchNotifications = async () => {
    if (!user?.id || !token) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/notifications/user/${user.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(`API error: ${res.status}`);
      const data = await res.json();
      setNotifications(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err.message || 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  };

  const markRead = async (id: string) => {
    if (!token) return;
    try {
      await fetch(`${import.meta.env.VITE_API_URL}/notifications/${id}/read`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000);
    return () => clearInterval(interval);
  }, [user, token]);

  if (!user) return <DashboardLayout><p>Loading user...</p></DashboardLayout>;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Bell className="w-5 h-5" />
          <h1 className="text-3xl font-bold">Notifications</h1>
        </div>

        {loading && <p>Loading notifications...</p>}
        {error && <p className="text-red-500">{error}</p>}

        {notifications.length === 0 && !loading && (
          <p className="text-muted-foreground">No notifications yet.</p>
        )}

        <div className="grid gap-3">
          {notifications.map((notification) => (
            <Card 
              key={notification._id} 
              className={`transition-all ${
                notification.isRead 
                  ? 'bg-slate-50' 
                  : 'border-2 border-red-500 bg-red-50'
              }`}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className={`font-semibold ${notification.isRead ? 'text-slate-700' : 'text-red-700'}`}>
                        {notification.title}
                      </h3>
                      {!notification.isRead && (
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-bold bg-red-500 text-white animate-pulse">
                          NEW
                        </span>
                      )}
                    </div>
                    <p className={`text-sm mt-1 ${notification.isRead ? 'text-muted-foreground' : 'text-red-600'}`}>
                      {notification.message}
                    </p>
                    <p className="text-xs text-gray-500 mt-2">{new Date(notification.createdAt).toLocaleString()}</p>
                  </div>
                  {!notification.isRead && (
                    <Button 
                      size="sm" 
                      onClick={() => markRead(notification._id)}
                      className="bg-red-600 hover:bg-red-700 text-white"
                    >
                      <Check className="w-3 h-3 mr-1" /> Mark read
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Notifications;
