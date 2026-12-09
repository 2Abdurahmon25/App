import { useEffect, useMemo, useState } from "react";
import { getCourses } from "../api/courses.js";
import {
  getCourseDuration,
  getLocalizedCourseCategory,
} from "../utils/course.js";
import CourseCard from "./CourseCard.jsx";
import "./CourseCatalog.css";

const sortOptions = [
  { value: "newest", label: "Eng yangi" },
  { value: "title", label: "Sarlavha bo‘yicha" },
  { value: "duration", label: "Davomiylik bo‘yicha" },
];

export default function CourseCatalog() {
  const [courses, setCourses] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadCourses() {
      try {
        const availableCourses = await getCourses(controller.signal);
        if (!controller.signal.aborted) {
          setCourses(availableCourses);
          setError("");
          setIsLoading(false);
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(requestError.message || "Kurslarni yuklab bo‘lmadi.");
          setIsLoading(false);
        }
      }
    }

    loadCourses();
    return () => controller.abort();
  }, [retryCount]);

  const categories = useMemo(
    () =>
      [...new Set(courses.map(getLocalizedCourseCategory))].sort((a, b) =>
        a.localeCompare(b),
      ),
    [courses],
  );

  const filteredCourses = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();

    const matched = courses.filter((course) => {
      const category = getLocalizedCourseCategory(course);
      const matchesCategory =
        !selectedCategory || category === selectedCategory;
      const searchableText = [course.title, course.description, category]
        .join(" ")
        .toLocaleLowerCase();

      return matchesCategory && searchableText.includes(normalizedSearch);
    });

    return matched.sort((a, b) => {
      if (sortBy === "title") {
        return a.title.localeCompare(b.title);
      }
      if (sortBy === "duration") {
        return getCourseDuration(a) - getCourseDuration(b);
      }
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });
  }, [courses, search, selectedCategory, sortBy]);

  const hasFilters = Boolean(search.trim() || selectedCategory);

  function retryLoading() {
    setError("");
    setIsLoading(true);
    setRetryCount((count) => count + 1);
  }

  function clearFilters() {
    setSearch("");
    setSelectedCategory("");
  }

  return (
    <section
      className="course-catalog"
      id="courses"
      aria-labelledby="course-catalog-title"
    >
      <div className="course-catalog-heading">
        <div>
          <p className="eyebrow">Kurs katalogi</p>
          <h2 id="course-catalog-title">O‘zingizga mos yo‘nalishni toping</h2>
          <p className="course-catalog-subtitle">
            Har bir kurs bepul. Yo‘nalishni tanlang, o‘quv reja bilan tanishing
            va o‘qishni bugun boshlang.
          </p>
        </div>
        {!isLoading && !error && courses.length > 0 && (
          <p className="course-results-count" aria-live="polite">
            {filteredCourses.length} ta kurs
          </p>
        )}
      </div>

      <div className="course-catalog-controls">
        <label className="course-search">
          <span className="sr-only">Kurslarni qidirish</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Kurs nomi yoki mavzu bo‘yicha qidirish"
          />
        </label>

        <label className="course-sort">
          <span>Saralash</span>
          <select
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value)}
          >
            {sortOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {categories.length > 1 && (
        <div
          className="course-category-pills"
          role="group"
          aria-label="Yo‘nalish bo‘yicha filtrlash"
        >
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
      )}

      {isLoading && (
        <div className="course-grid" aria-label="Kurslar yuklanmoqda" role="status">
          {[0, 1, 2].map((item) => (
            <div className="skeleton-card" key={item}>
              <div className="skeleton skeleton-course-media" />
              <div className="skeleton skeleton-line" style={{ width: "45%" }} />
              <div className="skeleton skeleton-line" />
              <div className="skeleton skeleton-line" />
              <span className="sr-only">Kurslar yuklanmoqda…</span>
            </div>
          ))}
        </div>
      )}

      {!isLoading && error && (
        <div className="state-box state-box-error" role="alert">
          <h3>Kurslarni yuklab bo‘lmadi</h3>
          <p>{error}</p>
          <button type="button" className="btn btn-secondary" onClick={retryLoading}>
            Qayta urinish
          </button>
        </div>
      )}

      {!isLoading && !error && courses.length === 0 && (
        <div className="state-box">
          <h3>Hozircha kurslar mavjud emas</h3>
          <p>
            O‘qituvchilar kurs qo‘shgach, ular shu yerda paydo bo‘ladi. Keyinroq
            yana tekshiring.
          </p>
        </div>
      )}

      {!isLoading && !error && courses.length > 0 && (
        <>
          {filteredCourses.length > 0 ? (
            <div className="course-grid">
              {filteredCourses.map((course) => (
                <CourseCard key={course._id} course={course} />
              ))}
            </div>
          ) : (
            <div className="state-box">
              <h3>Qidiruvga mos kurs topilmadi</h3>
              <p>Boshqa kalit so‘z kiriting yoki filtrlarni tozalab ko‘ring.</p>
              <button type="button" className="btn btn-secondary" onClick={clearFilters}>
                Filtrlarni tozalash
              </button>
            </div>
          )}
          {hasFilters && filteredCourses.length > 0 && (
            <div className="course-catalog-footer">
              <button type="button" className="inline-link course-clear-btn" onClick={clearFilters}>
                Filtrlarni tozalash
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
