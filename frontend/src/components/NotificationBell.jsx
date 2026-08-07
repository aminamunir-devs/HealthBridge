import { useState, useEffect, useCallback, useRef } from "react";
import Spinner from "./Spinner";

// How often we ask the server for new notifications (30 seconds)
const POLL_INTERVAL = 30000;

// Colour and icon shape for each notification type
const TYPE_STYLES = {
  booking: {
    color: "bg-blue-50 text-blue-600",
    icon: "M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z",
  },
  cancellation: {
    color: "bg-rose-50 text-rose-600",
    icon: "M10 9l4 4m0-4l-4 4m8-2a9 9 0 11-18 0 9 9 0 0118 0z",
  },
  status_change: {
    color: "bg-amber-50 text-amber-600",
    icon: "M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15",
  },
  general: {
    color: "bg-gray-100 text-gray-500",
    icon: "M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  },
};

// Turns a date into "just now", "5m ago", "3h ago", "2d ago"
function formatTime(dateString) {
  if (!dateString) return "";

  const minutes = Math.floor((Date.now() - new Date(dateString)) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;

  return new Date(dateString).toLocaleDateString();
}

export default function NotificationBell() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Points at the wrapper div, so we can check if a click landed outside it
  const boxRef = useRef(null);

  const fetchNotifications = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      const res = await fetch("/api/notifications", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error("Request failed");

      const data = await res.json();
      setNotifications(data.data || []);
      setUnreadCount(data.unreadCount || 0);
      setError("");
    } catch (err) {
      console.error("Failed to fetch notifications:", err);
      setError("Could not load notifications");
    } finally {
      setLoading(false);
    }
  }, []);

  // Load once, then keep checking. We skip the check when the tab is hidden
  // because nobody is looking at the bell.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchNotifications();

    const checkForNew = () => {
      if (document.visibilityState === "visible") fetchNotifications();
    };

    const interval = setInterval(checkForNew, POLL_INTERVAL);
    document.addEventListener("visibilitychange", checkForNew);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", checkForNew);
    };
  }, [fetchNotifications]);

  // Close the dropdown when you click outside it or press Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleClick = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };

    const handleKey = (e) => {
      if (e.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);

    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [isOpen]);

  const handleMarkAsRead = async (notification) => {
    if (notification.isRead) return;

    // Update the screen straight away so the click feels instant
    setNotifications((list) =>
      list.map((n) => (n._id === notification._id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((count) => Math.max(0, count - 1));

    try {
      const token = localStorage.getItem("token");
      await fetch(`/api/notifications/${notification._id}/read`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (err) {
      console.error("Failed to mark notification as read", err);
      fetchNotifications(); // something went wrong, reload the real values
    }
  };

  const handleMarkAllRead = async () => {
    setNotifications((list) => list.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);

    try {
      const token = localStorage.getItem("token");
      await fetch("/api/notifications/read-all", {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (err) {
      console.error("Failed to mark all as read", err);
      fetchNotifications();
    }
  };

  return (
    <div className="relative inline-block" ref={boxRef}>
      {/* Bell Button */}
      <button
        onClick={() => {
          setIsOpen(!isOpen);
          fetchNotifications();
        }}
        className={`relative p-2 rounded-lg transition cursor-pointer ${
          isOpen
            ? "bg-blue-50 text-blue-600"
            : "text-gray-500 hover:text-gray-900 hover:bg-gray-100"
        }`}
        aria-label="Notifications"
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.8"
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>

        {/* Red unread badge */}
        {unreadCount > 0 && (
          <span className="absolute top-0 right-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="dropdown-animation absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-lg border border-gray-200 z-50 overflow-hidden">
          {/* Dropdown header */}
          <div className="flex justify-between items-center px-4 py-3 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-gray-900 text-sm">Notifications</h3>
              {unreadCount > 0 && (
                <span className="bg-blue-50 text-blue-600 text-[10px] font-bold px-2 py-0.5 rounded-full">
                  {unreadCount} new
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="text-xs font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
              >
                Mark all read
              </button>
            )}
          </div>

          {/* Dropdown body */}
          <div className="max-h-96 overflow-y-auto">
            {loading ? (
              <Spinner label="" size="sm" />
            ) : error ? (
              <div className="py-10 text-center">
                <p className="text-sm font-medium text-rose-600">{error}</p>
                <button
                  onClick={fetchNotifications}
                  className="mt-2 text-xs font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                >
                  Try again
                </button>
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-sm font-medium text-gray-700">All caught up</p>
                <p className="text-xs text-gray-400 mt-1">
                  New alerts will appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-gray-50">
                {notifications.map((n) => {
                  const style = TYPE_STYLES[n.type] || TYPE_STYLES.general;

                  return (
                    <div
                      key={n._id}
                      onClick={() => handleMarkAsRead(n)}
                      className={`flex gap-3 px-4 py-3 cursor-pointer transition hover:bg-gray-50 ${
                        !n.isRead ? "bg-blue-50/40" : ""
                      }`}
                    >
                      {/* Coloured icon circle */}
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${style.color}`}
                      >
                        <svg
                          className="h-4 w-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d={style.icon}
                          />
                        </svg>
                      </div>

                      {/* Title, time and message */}
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-baseline gap-2">
                          <p
                            className={`text-sm truncate ${
                              !n.isRead
                                ? "font-semibold text-gray-900"
                                : "font-medium text-gray-600"
                            }`}
                          >
                            {n.title || "Notification"}
                          </p>
                          <span className="text-[10px] text-gray-400 shrink-0">
                            {formatTime(n.createdAt)}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 leading-relaxed mt-0.5">
                          {n.message}
                        </p>
                      </div>

                      {/* Blue dot for unread */}
                      {!n.isRead && (
                        <div className="mt-2 h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
