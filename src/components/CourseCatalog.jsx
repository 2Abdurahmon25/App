import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getCourses } from "../api/courses.js";
import "./CourseCatalog.css";

function getCategory(course) {
  return typeof course.category === "string" && course.category.trim()
    ? course.category.trim()
    : "General";
}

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
          setError(requestError.message || "Courses could not be loaded.");
          setIsLoading(false);
        }
      }
    }

    loadCourses();
    return () => controller.abort();
  }, [retryCount]);

  const categories = useMemo(
    () => [...new Set(courses.map(getCategory))].sort((a, b) => a.localeCompare(b)),
    [courses],
  );

  const filteredCourses = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();

    return courses.filter((course) => {
      const category = getCategory(course);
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
          <p className="course-eyebrow">FIND YOUR NEXT STEP</p>
          <h2 id="course-catalog-title">Explore available courses</h2>
        </div>
        <p>Search by subject or browse categories to find a course for you.</p>
      </div>

      <div className="course-catalog-controls">
        <label className="course-search">
          <span>Search courses</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Try “design” or “programming”"
          />
        </label>
        <label className="course-category-filter">
          <span>Category</span>
          <select
            value={selectedCategory}
            onChange={(event) => setSelectedCategory(event.target.value)}
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option value={category} key={category}>
                {category}
              </option>
            ))}
          </select>
        </label>
      </div>

      {isLoading && (
        <p className="course-feedback" role="status">
          Loading courses…
        </p>
      )}

      {!isLoading && error && (
        <div className="course-feedback course-feedback-error" role="alert">
          <p>{error}</p>
          <button type="button" onClick={retryLoading}>
            Try again
          </button>
        </div>
      )}

      {!isLoading && !error && courses.length === 0 && (
        <p className="course-feedback">
          No courses are available yet. Please check back soon.
        </p>
      )}

      {!isLoading && !error && courses.length > 0 && (
        <>
          <p className="course-results-count" aria-live="polite">
            {filteredCourses.length}{" "}
            {filteredCourses.length === 1 ? "course" : "courses"}
          </p>
          {filteredCourses.length > 0 ? (
            <div className="course-grid">
              {filteredCourses.map((course) => {
                const category = getCategory(course);
                return (
                  <article className="course-card" key={course._id}>
                    <div className="course-card-top">
                      <span className="course-category-badge">{category}</span>
                      <span className="course-card-mark" aria-hidden="true">
                        {category.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <h3>{course.title}</h3>
                    <p>{course.description}</p>
                    <Link
                      className="course-card-link"
                      to={`/courses/${encodeURIComponent(course._id)}`}
                    >
                      View course <span aria-hidden="true">→</span>
                    </Link>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="course-feedback">
              <p>No courses match those search filters.</p>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSelectedCategory("");
                }}
              >
                Clear filters
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
