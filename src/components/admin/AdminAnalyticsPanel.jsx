import { useState } from "react";

function TrendChart({ title, subtitle, data = [], emptyText, color = "var(--accent, #22c55e)" }) {
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const maxVal = Math.max(1, ...data.map((d) => d.count || 0));

  return (
    <section className="admin-workspace-panel admin-chart-panel">
      <div className="admin-panel-heading">
        <div>
          <h3>{title}</h3>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {hoveredIndex !== null && data[hoveredIndex] && (
          <span className="admin-chart-tooltip-pill">
            {data[hoveredIndex].date}: <strong>{data[hoveredIndex].count}</strong>
          </span>
        )}
      </div>
      {data.length === 0 ? (
        <div className="admin-empty-box">{emptyText}</div>
      ) : (
        <div className="admin-svg-chart-wrap" role="img" aria-label={title}>
          <div className="admin-bar-chart">
            {data.map((point, idx) => {
              const heightPct = Math.max(4, Math.round(((point.count || 0) / maxVal) * 100));
              return (
                <div
                  key={point.date}
                  className={`admin-bar-col${hoveredIndex === idx ? " is-hovered" : ""}`}
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
                >
                  <div className="admin-bar-track">
                    <div
                      className="admin-bar-fill"
                      style={{ height: `${heightPct}%`, backgroundColor: color }}
                    />
                  </div>
                  {data.length <= 14 || idx % Math.ceil(data.length / 7) === 0 ? (
                    <span className="admin-bar-label">{point.date.slice(5)}</span>
                  ) : (
                    <span className="admin-bar-label" aria-hidden="true" />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

export default function AdminAnalyticsPanel({
  analytics,
  range,
  onRangeChange,
  isLoading,
  error,
  onRetry,
  t,
  getCourseTitle,
}) {
  const ranges = [
    { id: "7d", label: t("admin.range7d") },
    { id: "30d", label: t("admin.range30d") },
    { id: "90d", label: t("admin.range90d") },
    { id: "all", label: t("admin.rangeAll") },
  ];

  const statusCounts = analytics?.enrollmentStatusCounts || { active: 0, completed: 0, dropped: 0 };
  const totalStatus = (statusCounts.active || 0) + (statusCounts.completed || 0) + (statusCounts.dropped || 0);
  const completionRate = totalStatus > 0 ? Math.round(((statusCounts.completed || 0) / totalStatus) * 100) : 0;

  return (
    <div className="admin-analytics-view">
      <div className="admin-analytics-toolbar">
        <div>
          <h2>{t("admin.analyticsTitle")}</h2>
          <p>{t("admin.analyticsSubtitle")}</p>
        </div>
        <div className="admin-range-pills" role="group" aria-label={t("admin.timeRange")}>
          {ranges.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`admin-range-pill${range === item.id ? " is-active" : ""}`}
              onClick={() => onRangeChange(item.id)}
            >
              {item.label}
            </button>
          ))}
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
      ) : (
        <>
          <div className="admin-analytics-summary-grid">
            <article className="admin-kpi-card">
              <span>{t("admin.avgProgress")}</span>
              <strong>{analytics?.averageProgress ?? 0}%</strong>
            </article>
            <article className="admin-kpi-card">
              <span>{t("admin.completionRate")}</span>
              <strong>{completionRate}%</strong>
            </article>
            <article className="admin-kpi-card">
              <span>{t("admin.activeEnrollments")}</span>
              <strong>{statusCounts.active ?? 0}</strong>
            </article>
            <article className="admin-kpi-card">
              <span>{t("admin.completedEnrollments")}</span>
              <strong>{statusCounts.completed ?? 0}</strong>
            </article>
          </div>

          <div className="admin-analytics-charts-grid">
            <TrendChart
              title={t("admin.userGrowthTitle")}
              subtitle={t("admin.userGrowthSubtitle")}
              data={analytics?.userTrend || []}
              emptyText={t("admin.noTrendData")}
            />
            <TrendChart
              title={t("admin.enrollmentTrendTitle")}
              subtitle={t("admin.enrollmentTrendSubtitle")}
              data={analytics?.enrollmentTrend || []}
              emptyText={t("admin.noTrendData")}
              color="#34d399"
            />
          </div>

          <div className="admin-analytics-charts-grid">
            <section className="admin-workspace-panel">
              <div className="admin-panel-heading">
                <div>
                  <h3>{t("admin.topCoursesTitle")}</h3>
                  <p>{t("admin.topCoursesSubtitle")}</p>
                </div>
              </div>
              {!analytics?.topCourses?.length ? (
                <div className="admin-empty-box">{t("admin.noTrendData")}</div>
              ) : (
                <div className="admin-ranked-list">
                  {analytics.topCourses.map((course) => (
                    <div key={course._id} className="admin-ranked-item">
                      <div>
                        <strong>{getCourseTitle(course)}</strong>
                        <small>{course.category || t("admin.uncategorized")}</small>
                      </div>
                      <div className="admin-ranked-metrics">
                        <span>{course.enrollments} {t("admin.enrollmentsCount")}</span>
                        <small>{course.avgProgress ?? 0}% {t("admin.avgLabel")}</small>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="admin-workspace-panel">
              <div className="admin-panel-heading">
                <div>
                  <h3>{t("admin.lowEngagementTitle")}</h3>
                  <p>{t("admin.lowEngagementSubtitle")}</p>
                </div>
              </div>
              {!analytics?.lowEngagementCourses?.length ? (
                <div className="admin-empty-box">{t("admin.noTrendData")}</div>
              ) : (
                <div className="admin-ranked-list">
                  {analytics.lowEngagementCourses.map((course) => (
                    <div key={course._id} className="admin-ranked-item">
                      <div>
                        <strong>{getCourseTitle(course)}</strong>
                        <small>{course.category || t("admin.uncategorized")}</small>
                      </div>
                      <div className="admin-ranked-metrics">
                        <span>{course.enrollments} {t("admin.enrollmentsCount")}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
