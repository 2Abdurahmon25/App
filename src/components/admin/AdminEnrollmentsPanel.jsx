import { useState } from "react";
import Button from "../Button.jsx";

export default function AdminEnrollmentsPanel({
  enrollments = [],
  isLoading,
  error,
  onRetry,
  formatDate,
  getCourseTitle,
  t,
}) {
  const [selectedEnrollment, setSelectedEnrollment] = useState(null);

  if (error) {
    return (
      <div className="admin-error-banner" role="alert">
        <span>{error}</span>
        <button type="button" onClick={onRetry}>{t("admin.retry")}</button>
      </div>
    );
  }

  if (isLoading) {
    return <div className="admin-loading-state">{t("admin.loading")}</div>;
  }

  if (!enrollments.length) {
    return <div className="admin-empty-box">{t("admin.noEnrollments")}</div>;
  }

  return (
    <>
      <div className="admin-table-wrap">
        <table className="admin-data-table">
          <thead>
            <tr>
              <th>{t("admin.studentCol")}</th>
              <th>{t("admin.courseCol")}</th>
              <th>{t("admin.statusCol")}</th>
              <th>{t("admin.progressCol")}</th>
              <th>{t("admin.enrolledAtCol")}</th>
              <th>{t("admin.lastAccessedCol")}</th>
              <th>{t("admin.actionsCol")}</th>
            </tr>
          </thead>
          <tbody>
            {enrollments.map((item) => (
              <tr key={item._id}>
                <td>
                  <div className="admin-cell-primary">{item.student?.name || "—"}</div>
                  <div className="admin-cell-secondary">{item.student?.email || "—"}</div>
                </td>
                <td>
                  <div className="admin-cell-primary">{getCourseTitle(item.course)}</div>
                  <div className="admin-cell-secondary">{item.course?.category || "—"}</div>
                </td>
                <td>
                  <span className={`admin-status-badge is-${item.status || "active"}`}>
                    {t(`admin.enrollmentStatus.${item.status || "active"}`)}
                  </span>
                </td>
                <td>
                  <div className="admin-progress-cell">
                    <div className="admin-progress-bar">
                      <div
                        className="admin-progress-fill"
                        style={{ width: `${Math.min(100, Math.max(0, item.progressPercent || 0))}%` }}
                      />
                    </div>
                    <span>{item.progressPercent ?? 0}%</span>
                  </div>
                </td>
                <td>{formatDate(item.enrolledAt)}</td>
                <td>{formatDate(item.lastAccessedAt)}</td>
                <td>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setSelectedEnrollment(item)}
                  >
                    {t("admin.inspect")}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedEnrollment && (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true" aria-label={t("admin.enrollmentDetail")}>
          <div className="admin-modal-card">
            <div className="admin-modal-header">
              <h3>{t("admin.enrollmentDetail")}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setSelectedEnrollment(null)}>×</button>
            </div>
            <div className="admin-modal-body">
              <dl className="admin-detail-list">
                <div>
                  <dt>{t("admin.studentCol")}</dt>
                  <dd>{selectedEnrollment.student?.name || "—"} ({selectedEnrollment.student?.email || "—"})</dd>
                </div>
                <div>
                  <dt>{t("admin.courseCol")}</dt>
                  <dd>{getCourseTitle(selectedEnrollment.course)}</dd>
                </div>
                <div>
                  <dt>{t("admin.statusCol")}</dt>
                  <dd>{t(`admin.enrollmentStatus.${selectedEnrollment.status || "active"}`)}</dd>
                </div>
                <div>
                  <dt>{t("admin.progressCol")}</dt>
                  <dd>{selectedEnrollment.progressPercent ?? 0}%</dd>
                </div>
                <div>
                  <dt>{t("admin.enrolledAtCol")}</dt>
                  <dd>{formatDate(selectedEnrollment.enrolledAt)}</dd>
                </div>
                <div>
                  <dt>{t("admin.lastAccessedCol")}</dt>
                  <dd>{formatDate(selectedEnrollment.lastAccessedAt)}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
