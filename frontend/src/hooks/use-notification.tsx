import { useEffect, useState, useRef } from 'react';
import { toast } from 'sonner';

interface NotificationItem {
  _id: string;
  userId: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

let hasInteracted = false;
if (typeof window !== 'undefined') {
  window.addEventListener('click', () => { hasInteracted = true; }, { once: true });
}

const playAlertSound = () => {
  if (!hasInteracted) return;
  try {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(880, audioCtx.currentTime);
    gainNode.gain.setValueAtTime(0.001, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.2, audioCtx.currentTime + 0.02);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.4);

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.45);
  } catch (error) {
    console.error('Audio API unavailable', error);
  }
};

const getShownNotifications = (): string[] => {
  if (typeof window === 'undefined') return [];
  const stored = localStorage.getItem('shownNotifications');
  return stored ? JSON.parse(stored) : [];
};

const addShownNotification = (id: string) => {
  if (typeof window === 'undefined') return;
  const shown = getShownNotifications();
  if (!shown.includes(id)) {
    shown.push(id);
    localStorage.setItem('shownNotifications', JSON.stringify(shown));
  }
};

export const useNotificationPolling = (userId?: string, token?: string) => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shownNotificationsRef = useRef<string[]>([]);

  useEffect(() => {
    shownNotificationsRef.current = getShownNotifications();
  }, []);

  useEffect(() => {
    if (!userId || !token) return;

    const fetchNotifications = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`${import.meta.env.VITE_API_URL}/notifications/user/${userId}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (!res.ok) throw new Error(`API error: ${res.status}`);
        const data: NotificationItem[] = await res.json();

        // Find new unread notifications that haven't been shown yet
        const newUnreadNotifications = data.filter(
          (item) => !item.isRead && !shownNotificationsRef.current.includes(item._id)
        );

        // Show toasts only for genuinely new unread notifications
        if (newUnreadNotifications.length > 0) {
          newUnreadNotifications.forEach((item) => {
            toast.error(`🔔 ${item.title}: ${item.message}`, {
              duration: 6000,
              style: {
                backgroundColor: '#dc2626',
                color: '#ffffff',
                fontWeight: 'bold'
              }
            });
            addShownNotification(item._id);
            shownNotificationsRef.current.push(item._id);
          });
          playAlertSound();
        }

        setNotifications(data);
      } catch (err: any) {
        setError(err.message || 'Failed to load notifications');
      } finally {
        setLoading(false);
      }
    };

    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000);
    return () => clearInterval(interval);
  }, [userId, token]);

  const markAsRead = async (id: string) => {
    if (!token) return;
    try {
      await fetch(`${import.meta.env.VITE_API_URL}/notifications/${id}/read`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      setNotifications((prev) => prev.map((item) => (item._id === id ? { ...item, isRead: true } : item)));
    } catch (error) {
      console.error('Failed to mark notification read', error);
    }
  };

  return {
    notifications,
    unreadCount: notifications.filter((n) => !n.isRead).length,
    loading,
    error,
    markAsRead,
  };
};
