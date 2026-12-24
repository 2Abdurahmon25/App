import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Navbar from "./Navbar.jsx";
import CourseCard from "./CourseCard.jsx";
import DashboardSidebar from "./DashboardSidebar.jsx";
import usePreferences from "../context/usePreferences.js";
import useAuth from "../context/useAuth.js";
import { getCoursesCatalog } from "../api/courses.js";
import { getMyEnrollments } from "../api/enrollments.js";
import {
  getCourseDifficulty,
  getLocalizedCourseCategory,
} from "../utils/course.js";
import "./CourseCatalog.css";

export default function CourseCatalog({ showNavbar = false }) {
  const { t } = usePreferences();
  const { user, request } = useAuth();
  const [searchParams] = useSearchParams();
  const [courses, setCourses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [difficulties, setDifficulties] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [enrolledIds, setEnrolledIds] = useState(new Set());
  const [enrollmentOwner, setEnrollmentOwner] = useState("");
  const [search, setSearch] = useState(() => searchParams.get("search") || "");
  const [selectedCategory, setSelectedCategory] = useState(
    () => searchParams.get("category") || "",
  );
  const [selectedDifficulty, setSelectedDifficulty] = useState("");
  const [selectedInstructor, setSelectedInstructor] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [enrollmentError, setEnrollmentError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [enrollmentRetryCount, setEnrollmentRetryCount] = useState(0);
  const isStudent = user?.role === "student";
  const currentUserId = String(user?._id || user?.id || user?.email || "");

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadCourses() {
      if (page === 1) setIsLoading(true);
      else setIsLoadingMore(true);
      setError("");
      try {
        const result = await getCoursesCatalog({
          search,
          category: selectedCategory,
          difficulty: selectedDifficulty,
          sort: sortBy,
          page,
          limit: 9,
        }, controller.signal);
        if (active) {
          setCourses((previous) => page === 1
            ? result.courses
            : [...previous, ...result.courses]);
          setCategories(result.categories);
          setDifficulties(result.difficulties);
          setPagination(result.pagination);
        }
      } catch (requestError) {
        if (active && requestError?.name !== "AbortError") {
          setError(requestError.message || t("catalog.loadFailed"));
        }
      } finally {
        if (active) {
          setIsLoading(false);
          setIsLoadingMore(false);
        }
      }
    }

    const debounce = setTimeout(loadCourses, search.trim() ? 250 : 0);
    return () => {
      active = false;
      clearTimeout(debounce);
      controller.abort();
    };
  }, [search, selectedCategory, selectedDifficulty, sortBy, page, retryCount, t]);

  useEffect(() => {
    if (!isStudent) {
      return undefined;
    }

    let active = true;
    getMyEnrollments(request)
      .then((items) => {
        if (active) {
          setEnrolledIds(new Set(items.map((item) => String(item.course?._id))));
          setEnrollmentOwner(currentUserId);
          setEnrollmentError("");
        }
      })
      .catch((requestError) => {
        if (active) {
          setEnrollmentError(
            requestError.message || t("catalog.enrollmentLoadFailed"),
          );
        }
      });

    return () => {
      active = false;
    };
  }, [currentUserId, isStudent, request, enrollmentRetryCount, t]);

  const categoryOptions = useMemo(
    () => categories.map((category) => ({
      value: category,
      label: getLocalizedCourseCategory({ category }, t),
    })),
    [categories, t],
  );
  const difficultyOptions = useMemo(
    () => difficulties.map((difficulty) => ({
      value: difficulty,
      label: getCourseDifficulty({ difficulty }, t),
    })),
    [difficulties, t],
  );

  const instructorOptions = useMemo(() => {
    const names = new Set();
    for (const course of courses) {
      const name = course.instructor?.name || course.instructorName;
      if (name) names.add(name);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [courses]);

  const filteredCourses = useMemo(() => {
    if (!selectedInstructor) return courses;
    return courses.filter(
      (course) => (course.instructor?.name || course.instructorName) === selectedInstructor,
    );
  }, [courses, selectedInstructor]);

  const hasFilters = Boolean(
    search.trim() || selectedCategory || selectedDifficulty || selectedInstructor,
  );

  const featuredCourses = useMemo(() => {
    if (hasFilters || courses.length === 0) return [];
    return [...courses]
      .sort((a, b) => (b.enrolledCount || 0) - (a.enrolledCount || 0))
      .slice(0, 3);
  }, [courses, hasFilters]);

  const recommendedCourses = useMemo(() => {
    if (hasFilters || !isStudent || enrolledIds.size === 0) return [];
    const enrolledCategories = new Set(
      courses
        .filter((c) => enrolledIds.has(String(c._id || c.id)))
        .map((c) => c.category)
        .filter(Boolean),
    );
    return courses
      .filter((c) => !enrolledIds.has(String(c._id || c.id)))
      .sort((a, b) => {
        const aMatch = enrolledCategories.has(a.category) ? 1 : 0;
        const bMatch = enrolledCategories.has(b.category) ? 1 : 0;
        return bMatch - aMatch || (b.ratingAverage || 0) - (a.ratingAverage || 0);
      })
      .slice(0, 3);
  }, [courses, enrolledIds, hasFilters, isStudent]);

  function selectCategory(value) {
    setSelectedCategory(value);
    setPage(1);
    const results = document.getElementById("course-catalog-results");
    if (results) {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      results.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    }
  }

  function retryCourses() {
    setError("");
    setIsLoading(true);
    setPage(1);
    setCourses([]);
    setRetryCount((count) => count + 1);
  }

  function retryEnrollments() {
    setEnrollmentError("");
    setEnrollmentRetryCount((count) => count + 1);
  }

  const catalog = (
    <section
      className={`course-catalog ${showNavbar ? "course-catalog-route" : ""}`}
      id="courses"
      aria-labelledby="course-catalog-title"
    >
      <div className="course-catalog-heading">
        <div>
          <h1 id="course-catalog-title">{t("catalog.title")}</h1>
        </div>
        {!isLoading && !error && (
          <p className="course-results-count" aria-live="polite">
            {pagination?.total ?? filteredCourses.length} {t("catalog.courses")}
          </p>
        )}
      </div>

      {categoryOptions.length > 0 && (
        <div className="course-category-overview" aria-labelledby="course-category-overview-title">
          <div className="course-category-overview-heading">
            <h2 id="course-category-overview-title">{t("catalog.overviewTitle")}</h2>
            <p>{t("catalog.overviewHint")}</p>
          </div>
          <div className="course-category-strip" role="group" aria-label={t("catalog.overviewTitle")}>
            <button
              type="button"
              className={`course-overview-card ${selectedCategory === "" ? "is-active" : ""}`}
              aria-pressed={selectedCategory === ""}
              onClick={() => selectCategory("")}
            >
              <span>{t("catalog.all")}</span>
              <span aria-hidden="true">→</span>
            </button>
            {categoryOptions.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                className={`course-overview-card ${selectedCategory === value ? "is-active" : ""}`}
                aria-pressed={selectedCategory === value}
                onClick={() => selectCategory(value)}
              >
                <span>{label}</span>
                <span aria-hidden="true">→</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="course-catalog-controls">
        <label className="course-search">
          <span className="sr-only">{t("catalog.search")}</span>
          <span className="course-search-icon" aria-hidden="true">⌕</span>
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder={t("catalog.searchPlaceholder")}
          />
        </label>

        <label className="course-sort">
          <span>{t("catalog.sort")}</span>
          <select value={sortBy} onChange={(event) => {
            setSortBy(event.target.value);
            setPage(1);
          }}>
            <option value="newest">{t("catalog.newest")}</option>
            <option value="oldest">{t("catalog.oldest")}</option>
            <option value="popular">{t("catalog.popular")}</option>
            <option value="title">{t("catalog.titleSort")}</option>
          </select>
        </label>
      </div>

      <div className="course-filter-row">
        <div className="course-category-pills" role="group" aria-label={t("catalog.all")}>
          <button
            type="button"
            className={`course-pill ${selectedCategory === "" ? "is-active" : ""}`}
            onClick={() => {
              setSelectedCategory("");
              setPage(1);
            }}
            aria-pressed={selectedCategory === ""}
          >
            {t("catalog.all")}
          </button>
          {categoryOptions.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              className={`course-pill ${selectedCategory === value ? "is-active" : ""}`}
              onClick={() => {
                setSelectedCategory(value);
                setPage(1);
              }}
              aria-pressed={selectedCategory === value}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="course-difficulty-filter">
          <span>{t("catalog.level")}</span>
          <select
            value={selectedDifficulty}
            onChange={(event) => {
              setSelectedDifficulty(event.target.value);
              setPage(1);
            }}
            disabled={difficultyOptions.length === 0}
          >
            <option value="">
              {difficultyOptions.length ? t("catalog.allLevels") : t("catalog.noLevel")}
            </option>
            {difficultyOptions.map(({ value, label }) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>

        {instructorOptions.length > 0 && (
          <label className="course-difficulty-filter">
            <span>O‘qituvchi</span>
            <select
              value={selectedInstructor}
              onChange={(event) => setSelectedInstructor(event.target.value)}
            >
              <option value="">Barcha o‘qituvchilar</option>
              {instructorOptions.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div id="course-catalog-results" className="course-catalog-results">
      {enrollmentError && (
        <div className="course-enrollment-notice" role="status">
          <span>{enrollmentError}</span>
          <button type="button" onClick={retryEnrollments}>{t("catalog.retry")}</button>
        </div>
      )}

      {isLoading && (
        <p className="course-feedback" role="status">{t("catalog.loading")}</p>
      )}

      {!isLoading && error && (
        <div className="course-feedback course-feedback-error" role="alert">
          <p>{error}</p>
          <button type="button" onClick={retryCourses}>{t("catalog.retry")}</button>
        </div>
      )}

      {!isLoading && !error && pagination?.total === 0 && !hasFilters && (
        <p className="course-feedback">
          {t("catalog.empty")}
        </p>
      )}

      {!isLoading && !error && pagination?.total === 0 && hasFilters && (
        <div className="course-feedback">
          <p>{t("catalog.noResults")}</p>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setSelectedCategory("");
              setSelectedDifficulty("");
              setSelectedInstructor("");
              setPage(1);
            }}
          >
            {t("catalog.clearFilters")}
          </button>
        </div>
      )}

      {!isLoading && !error && featuredCourses.length > 0 && (
        <div className="course-discovery-band" aria-label="Mashhur kurslar">
          <div className="course-discovery-band-head">
            <h2>Mashhur kurslar</h2>
          </div>
          <div className="course-grid">
            {featuredCourses.map((course) => (
              <CourseCard
                key={`featured-${course._id || course.id}`}
                course={course}
                enrolled={
                  enrollmentOwner === currentUserId
                  && enrolledIds.has(String(course._id || course.id))
                }
              />
            ))}
          </div>
        </div>
      )}

      {!isLoading && !error && recommendedCourses.length > 0 && (
        <div className="course-discovery-band" aria-label="Siz uchun tavsiya etiladi">
          <div className="course-discovery-band-head">
            <h2>Siz uchun tavsiya etiladi</h2>
          </div>
          <div className="course-grid">
            {recommendedCourses.map((course) => (
              <CourseCard
                key={`rec-${course._id || course.id}`}
                course={course}
                enrolled={false}
              />
            ))}
          </div>
        </div>
      )}

      {!isLoading && !error && filteredCourses.length > 0 && (
        <>
          <div className="course-grid">
            {filteredCourses.map((course) => (
              <CourseCard
                key={course._id || course.id}
                course={course}
                enrolled={
                  enrollmentOwner === currentUserId
                  && enrolledIds.has(String(course._id || course.id))
                }
              />
            ))}
          </div>
          {pagination?.page < pagination?.totalPages && (
            <div className="course-catalog-load-more">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={isLoadingMore}
                onClick={() => setPage((current) => current + 1)}
              >
                {isLoadingMore
                  ? t("catalog.loading")
                  : `${t("catalog.loadMore")} (${Math.max(0, pagination.total - courses.length)} ${t("catalog.remaining")})`}
              </button>
            </div>
          )}
        </>
      )}
      </div>
    </section>
  );

  if (!showNavbar) return catalog;

  const showDashboardSidebar =
    user?.role === "teacher" || user?.role === "admin";

  return showDashboardSidebar ? (
    <div className="course-catalog-page">
      <DashboardSidebar activeItem="explore" />
      <main className="course-catalog-shell">{catalog}</main>
    </div>
  ) : (
    <div className="course-catalog-page"><Navbar />{catalog}</div>
  );
}
