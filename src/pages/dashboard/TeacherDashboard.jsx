import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  createCourse,
  deleteCourse,
  getMyCourses,
  updateCourse,
} from "../../api/courses.js";
import {
  formatCourseDuration,
  getCourseDifficulty,
  getCourseDuration,
  getCourseLessonCount,
  getLocalizedCourseCategory,
} from "../../utils/course.js";

const difficulties = [
  { value: "beginner", label: "Boshlang‘ich" },
  { value: "intermediate", label: "O‘rta" },
  { value: "advanced", label: "Ilg‘or" },
];

function emptyForm() {
  return {
    title: "",
    description: "",
    category: "",
    difficulty: "beginner",
    estimatedDuration: "",
    thumbnail: "",
    outcomesText: "",
    requirementsText: "",
    curriculum: [],
  };
}

function formFromCourse(course) {
  return {
    title: course.title || "",
    description: course.description || "",
    category: course.category || "",
    difficulty: course.difficulty || "beginner",
    estimatedDuration: course.estimatedDuration
      ? String(course.estimatedDuration)
      : "",
    thumbnail: course.thumbnail || "",
    outcomesText: (course.learningOutcomes || []).join("\n"),
    requirementsText: (course.requirements || []).join("\n"),
    curriculum: (course.curriculum || []).map((section) => ({
      _id: section._id,
      title: section.title || "",
      lessons: (section.lessons || []).map((lesson) => ({
        _id: lesson._id,
        title: lesson.title || "",
        description: lesson.description || "",
        content: lesson.content || "",
        duration: lesson.duration ? String(lesson.duration) : "",
      })),
    })),
  };
}

function splitLines(value) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export default function TeacherDashboard({ request }) {
  const [courses, setCourses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    let active = true;

    getMyCourses(request)
      .then((items) => {
        if (active) {
          setCourses(items);
          setIsLoading(false);
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message || "Kurslaringizni yuklab bo‘lmadi.");
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [request, retryCount]);

  function openCreateForm() {
    setEditingCourse(null);
    setForm(emptyForm());
    setFormError("");
    setFeedback("");
    setFormOpen(true);
  }

  function openEditForm(course) {
    setEditingCourse(course);
    setForm(formFromCourse(course));
    setFormError("");
    setFeedback("");
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function closeForm() {
    setFormOpen(false);
    setEditingCourse(null);
    setFormError("");
  }

  function setField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFormError("");
  }

  function addSection() {
    setForm((prev) => ({
      ...prev,
      curriculum: [
        ...prev.curriculum,
        { title: "", lessons: [] },
      ],
    }));
  }

  function updateSection(index, patch) {
    setForm((prev) => ({
      ...prev,
      curriculum: prev.curriculum.map((section, sectionIndex) =>
        sectionIndex === index ? { ...section, ...patch } : section,
      ),
    }));
  }

  function removeSection(index) {
    setForm((prev) => ({
      ...prev,
      curriculum: prev.curriculum.filter(
        (_, sectionIndex) => sectionIndex !== index,
      ),
    }));
  }

  function addLesson(sectionIndex) {
    setForm((prev) => ({
      ...prev,
      curriculum: prev.curriculum.map((section, index) =>
        index === sectionIndex
          ? {
              ...section,
              lessons: [
                ...section.lessons,
                { title: "", description: "", content: "", duration: "" },
              ],
            }
          : section,
      ),
    }));
  }

  function updateLesson(sectionIndex, lessonIndex, patch) {
    setForm((prev) => ({
      ...prev,
      curriculum: prev.curriculum.map((section, index) => {
        if (index !== sectionIndex) return section;
        return {
          ...section,
          lessons: section.lessons.map((lesson, currentLessonIndex) =>
            currentLessonIndex === lessonIndex
              ? { ...lesson, ...patch }
              : lesson,
          ),
        };
      }),
    }));
  }

  function removeLesson(sectionIndex, lessonIndex) {
    setForm((prev) => ({
      ...prev,
      curriculum: prev.curriculum.map((section, index) => {
        if (index !== sectionIndex) return section;
        return {
          ...section,
          lessons: section.lessons.filter(
            (_, currentLessonIndex) => currentLessonIndex !== lessonIndex,
          ),
        };
      }),
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSaving) return;

    if (!form.title.trim() || !form.description.trim()) {
      setFormError("Kurs sarlavhasi va tavsifi to‘ldirilishi shart.");
      return;
    }

    const invalidSection = form.curriculum.some(
      (section) => !section.title.trim(),
    );
    if (invalidSection) {
      setFormError("Har bir bo‘lim sarlavhasini kiriting.");
      return;
    }

    const invalidLesson = form.curriculum.some((section) =>
      section.lessons.some((lesson) => !lesson.title.trim()),
    );
    if (invalidLesson) {
      setFormError("Har bir dars sarlavhasini kiriting.");
      return;
    }

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category.trim() || "Umumiy",
      difficulty: form.difficulty,
      estimatedDuration: Number(form.estimatedDuration) || 0,
      thumbnail: form.thumbnail.trim(),
      learningOutcomes: splitLines(form.outcomesText),
      requirements: splitLines(form.requirementsText),
      curriculum: form.curriculum.map((section) => ({
        ...(section._id ? { _id: section._id } : {}),
        title: section.title.trim(),
        lessons: section.lessons.map((lesson) => ({
          ...(lesson._id ? { _id: lesson._id } : {}),
          title: lesson.title.trim(),
          description: lesson.description.trim(),
          content: lesson.content.trim(),
          duration: Number(lesson.duration) || 0,
        })),
      })),
    };

    setIsSaving(true);
    setFormError("");

    try {
      if (editingCourse) {
        const updated = await updateCourse(request, editingCourse._id, payload);
        setCourses((prev) =>
          prev.map((course) =>
            course._id === updated._id ? updated : course,
          ),
        );
        setFeedback("Kurs muvaffaqiyatli yangilandi.");
      } else {
        const created = await createCourse(request, payload);
        setCourses((prev) => [created, ...prev]);
        setFeedback("Yangi kurs yaratildi.");
      }
      setFormOpen(false);
      setEditingCourse(null);
      setForm(emptyForm());
    } catch (requestError) {
      setFormError(requestError.message || "Kursni saqlab bo‘lmadi.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(course) {
    const confirmed = window.confirm(
      `“${course.title}” kursini o‘chirishni tasdiqlaysizmi? Bu amalni qaytarib bo‘lmaydi.`,
    );
    if (!confirmed) return;

    setFeedback("");
    try {
      await deleteCourse(request, course._id);
      setCourses((prev) => prev.filter((item) => item._id !== course._id));
      setFeedback("Kurs o‘chirildi.");
      if (editingCourse?._id === course._id) {
        closeForm();
      }
    } catch (requestError) {
      setFeedback(requestError.message || "Kursni o‘chirib bo‘lmadi.");
    }
  }

  if (isLoading) {
    return (
      <div className="dashboard-skeleton-grid" role="status">
        {[0, 1].map((item) => (
          <div className="skeleton-card" key={item}>
            <div className="skeleton skeleton-line" style={{ width: "40%" }} />
            <div className="skeleton skeleton-line" />
            <div className="skeleton skeleton-line" />
            <span className="sr-only">Kurslaringiz yuklanmoqda…</span>
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="state-box state-box-error" role="alert">
        <h2>Kurslaringizni yuklab bo‘lmadi</h2>
        <p>{error}</p>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            setIsLoading(true);
            setError("");
            setRetryCount((count) => count + 1);
          }}
        >
          Qayta urinish
        </button>
      </div>
    );
  }

  return (
    <div className="teacher-dashboard">
      <div className="teacher-toolbar">
        <div>
          <h2>O‘qituvchi ish maydoni</h2>
          <p>Kurslaringizni boshqaring va o‘quv rejani to‘ldiring.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreateForm}>
          + Yangi kurs
        </button>
      </div>

      {feedback && (
        <p className="teacher-feedback" role="status">
          {feedback}
        </p>
      )}

      {formOpen && (
        <section className="teacher-form-panel" aria-labelledby="course-form-title">
          <div className="teacher-form-head">
            <h2 id="course-form-title">
              {editingCourse ? "Kursni tahrirlash" : "Yangi kurs yaratish"}
            </h2>
            <button
              type="button"
              className="teacher-form-close"
              onClick={closeForm}
              aria-label="Formani yopish"
            >
              ✕
            </button>
          </div>

          <form className="teacher-form" onSubmit={handleSubmit} noValidate>
            <div className="teacher-form-grid">
              <label className="teacher-field teacher-field-wide">
                <span>Kurs sarlavhasi</span>
                <input
                  type="text"
                  value={form.title}
                  onChange={(event) => setField("title", event.target.value)}
                  placeholder="Masalan, Frontend asoslari"
                  maxLength={120}
                  required
                />
              </label>

              <label className="teacher-field">
                <span>Toifa</span>
                <input
                  type="text"
                  value={form.category}
                  onChange={(event) => setField("category", event.target.value)}
                  placeholder="Dasturlash"
                  maxLength={60}
                />
              </label>

              <label className="teacher-field">
                <span>Qiyinlik darajasi</span>
                <select
                  value={form.difficulty}
                  onChange={(event) => setField("difficulty", event.target.value)}
                >
                  {difficulties.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="teacher-field">
                <span>Davomiylik (daqiqa)</span>
                <input
                  type="number"
                  min="0"
                  max="100000"
                  value={form.estimatedDuration}
                  onChange={(event) =>
                    setField("estimatedDuration", event.target.value)
                  }
                  placeholder="240"
                />
              </label>

              <label className="teacher-field teacher-field-wide">
                <span>Muqova havolasi (ixtiyoriy)</span>
                <input
                  type="url"
                  value={form.thumbnail}
                  onChange={(event) => setField("thumbnail", event.target.value)}
                  placeholder="https://example.com/cover.jpg"
                  maxLength={500}
                />
              </label>

              <label className="teacher-field teacher-field-wide">
                <span>Kurs tavsifi</span>
                <textarea
                  rows={5}
                  value={form.description}
                  onChange={(event) => setField("description", event.target.value)}
                  placeholder="Kurs nima haqida va kim uchun ekanini yozing."
                  maxLength={5000}
                  required
                />
              </label>

              <label className="teacher-field">
                <span>O‘rganish natijalari (har biri yangi qatorda)</span>
                <textarea
                  rows={5}
                  value={form.outcomesText}
                  onChange={(event) => setField("outcomesText", event.target.value)}
                  placeholder={"HTML tuzilmasini yozish\nCSS bilan sahifa bezash"}
                />
              </label>

              <label className="teacher-field">
                <span>Talablar (har biri yangi qatorda)</span>
                <textarea
                  rows={5}
                  value={form.requirementsText}
                  onChange={(event) =>
                    setField("requirementsText", event.target.value)
                  }
                  placeholder={"Kompyuter va internet\nAsosiy kompyuter ko‘nikmalari"}
                />
              </label>
            </div>

            <div className="teacher-curriculum">
              <div className="teacher-curriculum-head">
                <div>
                  <h3>O‘quv reja</h3>
                  <p>Bo‘limlar va darslarni tartib bilan qo‘shing.</p>
                </div>
                <button type="button" className="btn btn-secondary" onClick={addSection}>
                  + Bo‘lim
                </button>
              </div>

              {form.curriculum.length === 0 && (
                <p className="teacher-curriculum-empty">
                  O‘quv reja hali bo‘sh. “Bo‘lim” tugmasidan boshlang.
                </p>
              )}

              {form.curriculum.map((section, sectionIndex) => (
                <div className="teacher-section" key={section._id || sectionIndex}>
                  <div className="teacher-section-head">
                    <span className="teacher-section-index">
                      {String(sectionIndex + 1).padStart(2, "0")}
                    </span>
                    <input
                      type="text"
                      value={section.title}
                      onChange={(event) =>
                        updateSection(sectionIndex, { title: event.target.value })
                      }
                      placeholder="Bo‘lim nomi"
                      aria-label={`${sectionIndex + 1}-bo‘lim nomi`}
                      maxLength={120}
                    />
                    <button
                      type="button"
                      className="teacher-remove-btn"
                      onClick={() => removeSection(sectionIndex)}
                    >
                      Bo‘limni o‘chirish
                    </button>
                  </div>

                  {section.lessons.map((lesson, lessonIndex) => (
                    <div className="teacher-lesson" key={lesson._id || lessonIndex}>
                      <div className="teacher-lesson-top">
                        <input
                          type="text"
                          value={lesson.title}
                          onChange={(event) =>
                            updateLesson(sectionIndex, lessonIndex, {
                              title: event.target.value,
                            })
                          }
                          placeholder="Dars sarlavhasi"
                          aria-label={`${sectionIndex + 1}-bo‘lim ${lessonIndex + 1}-dars sarlavhasi`}
                          maxLength={160}
                        />
                        <input
                          type="number"
                          min="0"
                          max="100000"
                          value={lesson.duration}
                          onChange={(event) =>
                            updateLesson(sectionIndex, lessonIndex, {
                              duration: event.target.value,
                            })
                          }
                          placeholder="Daqiqa"
                          aria-label={`${sectionIndex + 1}-bo‘lim ${lessonIndex + 1}-dars davomiyligi`}
                          className="teacher-lesson-duration"
                        />
                        <button
                          type="button"
                          className="teacher-remove-btn"
                          onClick={() => removeLesson(sectionIndex, lessonIndex)}
                          aria-label="Darsni o‘chirish"
                        >
                          ✕
                        </button>
                      </div>
                      <input
                        type="text"
                        value={lesson.description}
                        onChange={(event) =>
                          updateLesson(sectionIndex, lessonIndex, {
                            description: event.target.value,
                          })
                        }
                        placeholder="Qisqa tavsif (ixtiyoriy)"
                        aria-label="Dars tavsifi"
                        maxLength={1000}
                      />
                      <textarea
                        rows={3}
                        value={lesson.content}
                        onChange={(event) =>
                          updateLesson(sectionIndex, lessonIndex, {
                            content: event.target.value,
                          })
                        }
                        placeholder="Dars matni yoki o‘quv materiali"
                        aria-label="Dars matni"
                        maxLength={20000}
                      />
                    </div>
                  ))}

                  <button
                    type="button"
                    className="teacher-add-lesson"
                    onClick={() => addLesson(sectionIndex)}
                  >
                    + Dars qo‘shish
                  </button>
                </div>
              ))}
            </div>

            {formError && (
              <p className="teacher-form-error" role="alert">
                {formError}
              </p>
            )}

            <div className="teacher-form-actions">
              <button type="submit" className="btn btn-primary" disabled={isSaving}>
                {isSaving
                  ? "Saqlanmoqda…"
                  : editingCourse
                    ? "O‘zgarishlarni saqlash"
                    : "Kursni yaratish"}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={closeForm}
                disabled={isSaving}
              >
                Bekor qilish
              </button>
            </div>
          </form>
        </section>
      )}

      <section aria-labelledby="teacher-courses-title">
        <div className="dashboard-section-header">
          <h2 id="teacher-courses-title">Mening kurslarim</h2>
          <span className="dashboard-enrollment-count">
            {courses.length} ta kurs
          </span>
        </div>

        {courses.length === 0 ? (
          <div className="state-box">
            <h3>Hali kurs yaratmagansiz</h3>
            <p>
              Birinchi kursni yarating, tavsif va o‘quv rejani qo‘shing. Kurs
              darhol katalogda paydo bo‘ladi.
            </p>
            <button type="button" className="btn btn-primary" onClick={openCreateForm}>
              Kurs yaratish
            </button>
          </div>
        ) : (
          <div className="teacher-course-list">
            {courses.map((course) => (
              <article className="teacher-course-card" key={course._id}>
                <div className="teacher-course-main">
                  <div className="teacher-course-badges">
                    <span className="badge">
                      {getLocalizedCourseCategory(course)}
                    </span>
                    <span className="badge badge-outline">
                      {getCourseDifficulty(course)}
                    </span>
                    <span className="badge badge-muted">
                      {getCourseLessonCount(course)} ta dars
                    </span>
                  </div>
                  <h3>{course.title}</h3>
                  <p>{course.description}</p>
                  <span className="teacher-course-meta">
                    {formatCourseDuration(getCourseDuration(course))} · Barkamol
                    o‘quv reja
                  </span>
                </div>

                <div className="teacher-course-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => openEditForm(course)}
                  >
                    Tahrirlash
                  </button>
                  <Link
                    className="btn btn-secondary"
                    to={`/courses/${encodeURIComponent(course._id)}`}
                  >
                    Ko‘rish
                  </Link>
                  <button
                    type="button"
                    className="teacher-delete-btn"
                    onClick={() => handleDelete(course)}
                  >
                    O‘chirish
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
