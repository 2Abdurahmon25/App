import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getCourses } from "../api/courses.js";
import { getLocalizedCourseCategory } from "../utils/course.js";
import "./CourseCatalog.css";

export default function CourseCatalog() {
  const [courses, setCourses] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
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
    () => [...new Set(courses.map(getLocalizedCourseCategory))]
      .sort((a, b) => a.localeCompare(b)),
    [courses],
  );

  const filteredCourses = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();

    return courses.filter((course) => {
      const category = getLocalizedCourseCategory(course);
      const matchesCategory =
        !selectedCategory || category === selectedCategory;
      const searchableText = [
        course.title,
        course.description,
        category,
      ].join(" ").toLocaleLowerCase();

      return matchesCategory && searchableText.includes(normalizedSearch);
    });
  }, [courses, search, selectedCategory]);

  function retryLoading() {
    setError("");
    setIsLoading(true);
    setRetryCount((count) => count + 1);
  }

  return (
    <section
      className="course-catalog"
      id="courses"
      aria-labelledby="course-catalog-title"
    >
      <div className="course-catalog-heading">
        <div>
          <h2 id="course-catalog-title">Mavjud kurslarni ko‘rib chiqing</h2>
          <p className="course-catalog-subtitle">
            Kurslarni qidiring yoki o‘zingizga mos yo‘nalishni tanlang.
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
            placeholder="Kurs nomi yoki mavzu bo‘yicha qidirish..."
          />
        </label>

        {categories.length > 0 && (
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
      </div>

      {isLoading && (
        <p className="course-feedback" role="status">
          Kurslar yuklanmoqda…
        </p>
      )}

      {!isLoading && error && (
        <div className="course-feedback course-feedback-error" role="alert">
          <p>{error}</p>
          <button type="button" onClick={retryLoading}>
            Qayta urinish
          </button>
        </div>
      )}

      {!isLoading && !error && courses.length === 0 && (
        <p className="course-feedback">
          Hozircha kurslar mavjud emas. Keyinroq yana tekshiring.
        </p>
      )}

      {!isLoading && !error && courses.length > 0 && (
        <>
          {filteredCourses.length > 0 ? (
            <div className="course-grid">
              {filteredCourses.map((course) => {
                const category = getLocalizedCourseCategory(course);
                return (
                  <article className="course-card" key={course._id}>
                    <div className="course-card-top">
                      <span className="course-category-badge">{category}</span>
                    </div>
                    <h3>{course.title}</h3>
                    <p>{course.description}</p>
                    <Link
                      className="course-card-link"
                      to={`/courses/${encodeURIComponent(course._id)}`}
                    >
                      Kursni ko‘rish
                    </Link>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="course-feedback">
              <p>Qidiruv mezonlariga mos kurs topilmadi.</p>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSelectedCategory("");
                }}
              >
                Filtrlarni tozalash
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
