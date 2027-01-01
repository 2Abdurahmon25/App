import { Link } from "react-router-dom";

export default function AdminNotificationsPanel({
  notifications = [],
  unreadCount = 0,
  unreadOnly = false,
  onToggleUnreadOnly,
  onMarkRead,
  onMarkAllRead,
  isLoading,
  error,
  onRetry,
  formatDate,
  t,
}) {
  return (
    <div className="admin-notifications-view">
      <div className="admin-analytics-toolbar">
        <div>
          <h2>{t("admin.notificationsTitle")}</h2>
          <p>{t("admin.notificationsSubtitle")}</p>
        </div>
        <div className="admin-notification-actions">
          <button
            type="button"
            className={`admin-range-pill${!unreadOnly ? " is-active" : ""}`}
            onClick={() => onToggleUnreadOnly(false)}
          >
            {t("admin.allNotifications")}
          </button>
          <button
            type="button"
            className={`admin-range-pill${unreadOnly ? " is-active" : ""}`}
            onClick={() => onToggleUnreadOnly(true)}
          >
            {t("admin.unreadOnly")} ({unreadCount})
          </button>
          {unreadCount > 0 && (
            <button type="button" className="admin-action-btn" onClick={onMarkAllRead}>
              {t("admin.markAllRead")}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="admin-error-banner" role="alert">
          <span>{error}</span>
          <button type="button" onClick={onRetry}>{t("admin.retry")}</button>
        </div>
      )}

      {isLoading ? (
        <div className="admin-loading-state">{t("admin.loading")}</div>
      ) : !notifications.length ? (
        <div className="admin-empty-box">{t("admin.noNotifications")}</div>
      ) : (
        <div className="admin-notification-list">
          {notifications.map((item) => {
            const id = item._id || item.id;
            return (
              <article
                key={id}
                className={`admin-notification-card${item.read ? " is-read" : " is-unread"}`}
              >
                <div className="admin-notification-main">
                  <div className="admin-notification-meta">
                    <span className="admin-status-badge">{item.type || "system"}</span>
                    <time>{formatDate(item.createdAt)}</time>
                  </div>
                  <h3>{item.title || t("admin.notificationDefaultTitle")}</h3>
                  {item.message && <p>{item.message}</p>}
                  {item.link && (
                    <Link to={item.link} className="admin-inline-link">
                      {t("admin.openTarget")} →
                    </Link>
                  )}
                </div>
                {!item.read && (
                  <button
                    type="button"
                    className="admin-action-btn"
                    onClick={() => onMarkRead(id)}
                  >
                    {t("admin.markRead")}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
