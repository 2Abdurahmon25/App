import { useEffect, useMemo, useState } from "react";
import Navbar from "./Navbar.jsx";
import CourseCard from "./CourseCard.jsx";
import DashboardSidebar from "./DashboardSidebar.jsx";
import useAuth from "../context/useAuth.js";
import { getCoursesCatalog } from "../api/courses.js";
import { getMyEnrollments } from "../api/enrollments.js";
import {
  getCourseDifficulty,
  getLocalizedCourseCategory,
} from "../utils/course.js";
import "./CourseCatalog.css";

export default function CourseCatalog({ showNavbar = false }) {
  const { user, request } = useAuth();
  const [courses, setCourses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [difficulties, setDifficulties] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [enrolledIds, setEnrolledIds] = useState(new Set());
  const [enrollmentOwner, setEnrollmentOwner] = useState("");
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedDifficulty, setSelectedDifficulty] = useState("");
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
          setError(requestError.message || "Kurslarni yuklab bo‘lmadi.");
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
  }, [search, selectedCategory, selectedDifficulty, sortBy, page, retryCount]);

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
            requestError.message || "Yozilish holatini yuklab bo‘lmadi.",
          );
        }
      });

    return () => {
      active = false;
    };
  }, [currentUserId, isStudent, request, enrollmentRetryCount]);

  const categoryOptions = useMemo(
    () => categories.map((category) => ({
      value: category,
      label: getLocalizedCourseCategory({ category }),
    })),
    [categories],
  );
  const difficultyOptions = useMemo(
    () => difficulties.map((difficulty) => ({
      value: difficulty,
      label: getCourseDifficulty({ difficulty }),
    })),
    [difficulties],
  );

  const filteredCourses = courses;
  const hasFilters = Boolean(search.trim() || selectedCategory || selectedDifficulty);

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
          <h1 id="course-catalog-title">Mavjud Kurslarni ko'rib chiqing...</h1>
        </div>
        {!isLoading && !error && (
          <p className="course-results-count" aria-live="polite">
            {pagination?.total ?? filteredCourses.length} ta kurs
          </p>
        )}
      </div>

      <div className="course-catalog-controls">
        <label className="course-search">
          <span className="sr-only">Kurslarni qidirish</span>
          <span className="course-search-icon" aria-hidden="true">⌕</span>
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Kurs nomi, mavzu yoki o‘qituvchi..."
          />
        </label>

        <label className="course-sort">
          <span>Tartiblash</span>
          <select value={sortBy} onChange={(event) => {
            setSortBy(event.target.value);
            setPage(1);
          }}>
            <option value="newest">Eng yangi</option>
            <option value="oldest">Eng eski</option>
            <option value="title">Nomi bo‘yicha</option>
          </select>
        </label>
      </div>

      <div className="course-filter-row">
        <div className="course-category-pills" role="group" aria-label="Toifa bo‘yicha filtrlash">
          <button
            type="button"
            className={`course-pill ${selectedCategory === "" ? "is-active" : ""}`}
            onClick={() => {
              setSelectedCategory("");
              setPage(1);
            }}
            aria-pressed={selectedCategory === ""}
          >
            Barchasi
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
          <span>Daraja</span>
          <select
            value={selectedDifficulty}
            onChange={(event) => {
              setSelectedDifficulty(event.target.value);
              setPage(1);
            }}
            disabled={difficultyOptions.length === 0}
          >
            <option value="">
              {difficultyOptions.length ? "Barcha darajalar" : "Daraja ko‘rsatilmagan"}
            </option>
            {difficultyOptions.map(({ value, label }) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
      </div>

      {enrollmentError && (
        <div className="course-enrollment-notice" role="status">
          <span>{enrollmentError}</span>
          <button type="button" onClick={retryEnrollments}>Qayta urinish</button>
        </div>
      )}

      {isLoading && (
        <p className="course-feedback" role="status">Kurslar yuklanmoqda…</p>
      )}

      {!isLoading && error && (
        <div className="course-feedback course-feedback-error" role="alert">
          <p>{error}</p>
          <button type="button" onClick={retryCourses}>Qayta urinish</button>
        </div>
      )}

      {!isLoading && !error && pagination?.total === 0 && !hasFilters && (
        <p className="course-feedback">
          Hozircha kurslar mavjud emas. Keyinroq yana tekshiring.
        </p>
      )}

      {!isLoading && !error && pagination?.total === 0 && hasFilters && (
        <div className="course-feedback">
          <p>Qidiruv mezonlariga mos kurs topilmadi.</p>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setSelectedCategory("");
              setSelectedDifficulty("");
              setPage(1);
            }}
          >
            Filtrlarni tozalash
          </button>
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
                  ? "Yuklanmoqda…"
                  : `Yana yuklash (${Math.max(0, pagination.total - courses.length)} ta qoldi)`}
              </button>
            </div>
          )}
        </>
      )}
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
