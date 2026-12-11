import { useEffect, useMemo, useState } from "react";
import Navbar from "./Navbar.jsx";
import CourseCard from "./CourseCard.jsx";
import DashboardSidebar from "./DashboardSidebar.jsx";
import useAuth from "../context/useAuth.js";
import { getCourses } from "../api/courses.js";
import { getMyEnrollments } from "../api/enrollments.js";
import {
  getCourseDifficulty,
  getLocalizedCourseCategory,
} from "../utils/course.js";
import "./CourseCatalog.css";

export default function CourseCatalog({ showNavbar = false }) {
  const { user, request } = useAuth();
  const [courses, setCourses] = useState([]);
  const [enrolledIds, setEnrolledIds] = useState(new Set());
  const [enrollmentOwner, setEnrollmentOwner] = useState("");
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedDifficulty, setSelectedDifficulty] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [visibleCount, setVisibleCount] = useState(9);
  const [isLoading, setIsLoading] = useState(true);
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
      try {
        const availableCourses = await getCourses(controller.signal);
        if (active) {
          setCourses(availableCourses);
          setError("");
          setIsLoading(false);
        }
      } catch (requestError) {
        if (active && requestError?.name !== "AbortError") {
          setError(requestError.message || "Kurslarni yuklab bo‘lmadi.");
          setIsLoading(false);
        }
      }
    }

    loadCourses();
    return () => {
      active = false;
      controller.abort();
    };
  }, [retryCount]);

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

  const categories = useMemo(
    () => [...new Set(courses.map(getLocalizedCourseCategory))]
      .sort((a, b) => a.localeCompare(b)),
    [courses],
  );
  const difficulties = useMemo(
    () => [...new Set(courses.map(getCourseDifficulty).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b)),
    [courses],
  );

  const filteredCourses = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();
    const filtered = courses.filter((course) => {
      const category = getLocalizedCourseCategory(course);
      const instructor = course.teacher && typeof course.teacher === "object"
        ? course.teacher.name || ""
        : "";
      const matchesCategory =
        !selectedCategory || category === selectedCategory;
      const difficulty = getCourseDifficulty(course);
      const matchesDifficulty =
        !selectedDifficulty || difficulty === selectedDifficulty;
      const searchableText = [
        course.title,
        course.description,
        category,
        instructor,
      ].join(" ").toLocaleLowerCase();

      return matchesCategory
        && matchesDifficulty
        && searchableText.includes(normalizedSearch);
    });

    return filtered.sort((left, right) => {
      if (sortBy === "title") {
        return left.title.localeCompare(right.title);
      }
      if (sortBy === "oldest") {
        return new Date(left.createdAt || 0) - new Date(right.createdAt || 0);
      }
      return new Date(right.createdAt || 0) - new Date(left.createdAt || 0);
    });
  }, [courses, search, selectedCategory, selectedDifficulty, sortBy]);

  function retryCourses() {
    setError("");
    setIsLoading(true);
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
            {filteredCourses.length} ta kurs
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
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Kurs nomi, mavzu yoki o‘qituvchi..."
          />
        </label>

        <label className="course-sort">
          <span>Tartiblash</span>
          <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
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
            onClick={() => setSelectedCategory("")}
            aria-pressed={selectedCategory === ""}
          >
            Barchasi
          </button>
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              className={`course-pill ${selectedCategory === category ? "is-active" : ""}`}
              onClick={() => setSelectedCategory(category)}
              aria-pressed={selectedCategory === category}
            >
              {category}
            </button>
          ))}
        </div>

        <label className="course-difficulty-filter">
          <span>Daraja</span>
          <select
            value={selectedDifficulty}
            onChange={(event) => setSelectedDifficulty(event.target.value)}
            disabled={difficulties.length === 0}
          >
            <option value="">
              {difficulties.length ? "Barcha darajalar" : "Daraja ko‘rsatilmagan"}
            </option>
            {difficulties.map((difficulty) => (
              <option key={difficulty} value={difficulty}>{difficulty}</option>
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

      {!isLoading && !error && courses.length === 0 && (
        <p className="course-feedback">
          Hozircha kurslar mavjud emas. Keyinroq yana tekshiring.
        </p>
      )}

      {!isLoading && !error && courses.length > 0 && (
        filteredCourses.length > 0 ? (
          <>
            <div className="course-grid">
              {filteredCourses.slice(0, visibleCount).map((course) => (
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
            {filteredCourses.length > visibleCount && (
              <div className="course-catalog-load-more">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setVisibleCount((prev) => prev + 9)}
                >
                  Yana yuklash ({filteredCourses.length - visibleCount} ta qoldi)
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="course-feedback">
            <p>Qidiruv mezonlariga mos kurs topilmadi.</p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setSelectedCategory("");
                setSelectedDifficulty("");
              }}
            >
              Filtrlarni tozalash
            </button>
          </div>
        )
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
