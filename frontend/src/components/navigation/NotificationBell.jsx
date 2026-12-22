import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import notificationService from '../../services/notification.service';
import { formatRelativeTime, formatExactDateTime } from '../../utils/formatters';
import {
  Bell,
  Check,
  CheckCheck,
  Loader2,
  Inbox,
  AlertCircle,
  ExternalLink,
  Briefcase,
  Building2,
  FileCheck2,
  Sparkles
} from 'lucide-react';

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;

const CATEGORY_CONFIG = {
  new_drive_eligible: {
    label: 'Opportunity',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
    icon: Sparkles
  },
  drive_submitted: {
    label: 'Drive Review',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    icon: Briefcase
  },
  drive_approved: {
    label: 'Drive Approved',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: Briefcase
  },
  drive_rejected: {
    label: 'Drive Rejected',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    icon: Briefcase
  },
  company_submitted: {
    label: 'Company Verification',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: Building2
  },
  company_verified: {
    label: 'Company Verified',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: Building2
  },
  company_rejected: {
    label: 'Company Rejected',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    icon: Building2
  },
  application_submitted: {
    label: 'Application',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    icon: FileCheck2
  },
  application_status_updated: {
    label: 'Status Update',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    icon: FileCheck2
  }
};

const VALID_ROLE_ROUTE_PREFIXES = {
  student: ['/student/'],
  recruiter: ['/recruiter/'],
  admin: ['/admin/']
};

/**
 * Resolves and validates actionable notification destination against actual application routes
 * and the authenticated user's permitted role prefix.
 */
export const resolveNotificationTarget = (notification, role) => {
  const entityType = notification?.relatedEntityType;
  const rawEntityId = notification?.relatedEntity ? String(notification.relatedEntity) : '';
  const entityId = OBJECT_ID_REGEX.test(rawEntityId) ? rawEntityId : '';
  const notifType = notification?.type || '';

  let target = '/';

  if (role === 'admin') {
    if (entityType === 'Company') {
      target = notifType === 'company_submitted' ? '/admin/companies?status=pending' : '/admin/companies';
    } else if (entityType === 'PlacementDrive') {
      target = entityId ? `/admin/drives?driveId=${entityId}` : '/admin/drives';
    } else if (entityType === 'Application') {
      target = entityId ? `/admin/applications?applicationId=${entityId}` : '/admin/applications';
    } else {
      target = '/admin/dashboard';
    }
  } else if (role === 'recruiter') {
    if (entityType === 'Company') {
      target = '/recruiter/company';
    } else if (entityType === 'PlacementDrive') {
      target = entityId ? `/recruiter/drives?driveId=${entityId}` : '/recruiter/drives';
    } else if (entityType === 'Application') {
      target = entityId ? `/recruiter/applicants?applicationId=${entityId}` : '/recruiter/applicants';
    } else {
      target = '/recruiter/dashboard';
    }
  } else if (role === 'student') {
    if (entityType === 'PlacementDrive') {
      target = entityId ? `/student/opportunities?driveId=${entityId}` : '/student/opportunities';
    } else if (entityType === 'Application') {
      target = entityId ? `/student/applications?applicationId=${entityId}` : '/student/applications';
    } else {
      target = '/student/dashboard';
    }
  }

  const allowedPrefixes = VALID_ROLE_ROUTE_PREFIXES[role] || [];
  if (!allowedPrefixes.some((prefix) => target.startsWith(prefix))) {
    return role ? `/${role}/dashboard` : '/';
  }
  return target;
};

const FILTER_TABS = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
  { key: 'read', label: 'Read' }
];

const PAGE_SIZE = 10;

const NotificationBell = () => {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'unread' | 'read'
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [markingAll, setMarkingAll] = useState(false);

  const containerRef = useRef(null);

  const fetchUnreadCount = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await notificationService.getUnreadCount();
      if (res?.success && res.data) {
        setUnreadCount(res.data.unreadCount ?? 0);
      }
    } catch {
      // Preserve count on transient poll error
    }
  }, [isAuthenticated]);

  const fetchNotifications = useCallback(
    async ({ targetPage = 1, append = false, tab = activeTab } = {}) => {
      if (!isAuthenticated) return;
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError('');

      try {
        const params = { page: targetPage, limit: PAGE_SIZE };
        if (tab === 'unread') params.unreadOnly = 'true';
        if (tab === 'read') params.isRead = 'true';

        const res = await notificationService.getNotifications(params);
        if (res?.success) {
          const incoming = res.data || [];
          setNotifications((prev) => {
            if (!append) return incoming;
            const seenIds = new Set(prev.map((item) => item._id));
            return [...prev, ...incoming.filter((item) => !seenIds.has(item._id))];
          });
          setUnreadCount(res.unreadCount ?? 0);
          setPage(targetPage);
          const totalPages = res.pagination?.totalPages ?? 1;
          setHasMore(Boolean(res.pagination?.hasMore ?? targetPage < totalPages));
        }
      } catch (err) {
        setError(err.response?.data?.message || 'Unable to load notifications.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [isAuthenticated, activeTab]
  );

  useEffect(() => {
    if (!isAuthenticated) return;
    fetchUnreadCount();

    const intervalId = setInterval(fetchUnreadCount, 30000);
    const handleRefreshEvent = (event) => {
      fetchUnreadCount();
      if (isOpen && !event?.detail?.unreadCountOnly) {
        fetchNotifications({ targetPage: 1, append: false, tab: activeTab });
      }
    };

    window.addEventListener('notifications-updated', handleRefreshEvent);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener('notifications-updated', handleRefreshEvent);
    };
  }, [isAuthenticated, isOpen, activeTab, fetchUnreadCount, fetchNotifications]);

  useEffect(() => {
    if (isOpen) {
      fetchNotifications({ targetPage: 1, append: false, tab: activeTab });
    }
  }, [isOpen, activeTab, fetchNotifications]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleMarkAsRead = async (id) => {
    try {
      const res = await notificationService.markAsRead(id);
      if (res?.success) {
        setNotifications((prev) => {
          const updated = prev.map((n) =>
            n._id === id ? { ...n, isRead: true, readAt: new Date().toISOString() } : n
          );
          return activeTab === 'unread' ? updated.filter((n) => !n.isRead) : updated;
        });
        setUnreadCount((prev) => Math.max(0, prev - 1));
        window.dispatchEvent(new CustomEvent('notifications-updated', { detail: { unreadCountOnly: true } }));
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update notification.');
    }
  };

  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0) return;
    setMarkingAll(true);
    setError('');
    try {
      const res = await notificationService.markAllAsRead();
      if (res?.success) {
        setNotifications((prev) => {
          const updated = prev.map((n) => ({ ...n, isRead: true, readAt: new Date().toISOString() }));
          return activeTab === 'unread' ? [] : updated;
        });
        setUnreadCount(0);
        window.dispatchEvent(new CustomEvent('notifications-updated', { detail: { unreadCountOnly: true } }));
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to mark notifications as read.');
    } finally {
      setMarkingAll(false);
    }
  };

  const handleNotificationClick = async (notification) => {
    if (!notification.isRead) {
      await handleMarkAsRead(notification._id);
    }
    setIsOpen(false);
    const target = resolveNotificationTarget(notification, user?.role);
    navigate(target);
  };

  if (!isAuthenticated) return null;

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Notifications"
        aria-expanded={isOpen}
        aria-haspopup="true"
        className="relative p-2 text-slate-600 hover:text-blue-600 hover:bg-slate-100 rounded-lg transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        <Bell className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
        {unreadCount > 0 && (
          <span
            data-testid="notification-unread-badge"
            className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center leading-none shadow-xs"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Notifications panel"
          className="fixed left-3 right-3 top-14 sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[400px] bg-white border border-slate-200 rounded-xl shadow-xl z-40 overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#142B4A] uppercase tracking-wider">
                Notification Center
              </span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700">
                  {unreadCount} unread
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllAsRead}
                disabled={markingAll}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-50 cursor-pointer focus:outline-none focus:underline"
              >
                {markingAll ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <CheckCheck className="w-3.5 h-3.5" />
                )}
                <span>Mark all read</span>
              </button>
            )}
          </div>

          {/* All / Unread / Read Filter Tabs */}
          <div className="px-3 py-2 border-b border-slate-100 bg-white flex items-center gap-1.5">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                  activeTab === tab.key
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/80'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Body */}
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {loading ? (
              <div className="py-10 flex flex-col items-center justify-center text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin text-blue-600 mb-1.5" />
                <span className="text-xs">Loading notifications...</span>
              </div>
            ) : error ? (
              <div className="p-4 text-xs text-rose-700 bg-rose-50/70 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                  <span>{error}</span>
                </div>
                <button
                  type="button"
                  onClick={() => fetchNotifications({ targetPage: 1, append: false, tab: activeTab })}
                  className="font-semibold underline hover:text-rose-900 cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-10 px-4 text-center text-slate-400">
                <Inbox className="w-7 h-7 mx-auto text-slate-300 mb-1.5" />
                <p className="text-xs font-semibold text-slate-700">
                  {activeTab === 'unread'
                    ? 'No unread notifications'
                    : activeTab === 'read'
                      ? 'No read notifications yet'
                      : "You're all caught up"}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Updates on drives, verifications, and applications will appear here.
                </p>
              </div>
            ) : (
              <>
                {notifications.map((notif) => {
                  const cat = CATEGORY_CONFIG[notif.type] || {
                    label: 'Notification',
                    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
                    icon: Bell
                  };
                  const CatIcon = cat.icon;

                  return (
                    <div
                      key={notif._id}
                      className={`p-3.5 transition ${
                        notif.isRead ? 'bg-white hover:bg-slate-50/70' : 'bg-blue-50/40 hover:bg-blue-50/70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleNotificationClick(notif)}
                          className="text-left flex-1 min-w-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 rounded-md"
                        >
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            {!notif.isRead && (
                              <span
                                className="w-2 h-2 rounded-full bg-blue-600 flex-shrink-0"
                                title="Unread"
                              />
                            )}
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border ${cat.badgeClass}`}
                            >
                              <CatIcon className="w-2.5 h-2.5" />
                              <span>{cat.label}</span>
                            </span>
                          </div>

                          <p
                            className={`text-xs leading-snug ${
                              notif.isRead ? 'font-semibold text-slate-800' : 'font-bold text-slate-900'
                            }`}
                          >
                            {notif.title}
                          </p>
                          <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                            {notif.message}
                          </p>
                          <div
                            className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[10px] text-slate-400"
                            title={formatExactDateTime(notif.createdAt)}
                          >
                            <span className="font-medium text-slate-500">
                              {formatRelativeTime(notif.createdAt)}
                            </span>
                            <span>•</span>
                            <span>{formatExactDateTime(notif.createdAt)}</span>
                            <span>•</span>
                            <span className="text-blue-600 font-semibold inline-flex items-center gap-0.5">
                              <span>Open</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </span>
                          </div>
                        </button>

                        {!notif.isRead && (
                          <button
                            type="button"
                            onClick={() => handleMarkAsRead(notif._id)}
                            title="Mark as read"
                            aria-label="Mark as read"
                            className="p-1.5 text-blue-600 hover:bg-blue-100 rounded-md transition flex-shrink-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {hasMore && (
                  <div className="p-2.5 bg-slate-50/70 text-center">
                    <button
                      type="button"
                      disabled={loadingMore}
                      onClick={() =>
                        fetchNotifications({ targetPage: page + 1, append: true, tab: activeTab })
                      }
                      className="w-full py-1.5 text-[11px] font-semibold text-blue-600 hover:bg-blue-50 rounded-lg border border-blue-200/80 bg-white transition cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                    >
                      {loadingMore && <Loader2 className="w-3 h-3 animate-spin" />}
                      <span>{loadingMore ? 'Loading more...' : 'Load older notifications'}</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
