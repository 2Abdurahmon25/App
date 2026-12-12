import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  createCourse,
  deleteCourse,
  getCourseInstructors,
  getManagedCourses,
  updateCourse,
} from "../api/courses.js";
import Button from "../components/Button.jsx";
import DashboardSidebar from "../components/DashboardSidebar.jsx";
import useAuth from "../context/useAuth.js";
import {
  getCourseCoverImage,
  getCourseDifficulty,
  getCourseLessonCount,
  getLocalizedCourseCategory,
} from "../utils/course.js";
import "./CourseManagement.css";

const emptyForm = {
  title: "",
  description: "",
  category: "",
  difficulty: "",
  status: "draft",
  curriculum: [],
  instructorId: "",
};

const courseThemes = [
  "Umumiy",
  "Texnologiya",
  "Dasturlash",
  "Veb dasturlash",
  "Dizayn",
  "Matematika",
  "Tabiiy fanlar",
  "Biznes",
  "Ma’lumotlar va raqamli ko‘nikmalar",
  "Ta’lim va samaradorlik",
];

function getFormValues(course) {
  if (!course) return { ...emptyForm };
  const teacherId = typeof course.teacher === "object"
    ? course.teacher?._id
    : course.teacher;
  return {
    title: course.title || "",
    description: course.description || "",
    category: course.category || "",
    difficulty: course.difficulty || "",
    status: course.status || "published",
    curriculum: Array.isArray(course.curriculum)
      ? course.curriculum.map((module) => ({
          title: module.title || "",
          description: module.description || "",
          lessons: Array.isArray(module.lessons)
            ? module.lessons.map((lesson) => ({
                title: lesson.title || "",
                description: lesson.description || "",
                durationMinutes: lesson.durationMinutes || "",
              }))
            : [],
        }))
      : [],
    instructorId: teacherId || "",
  };
}

function getInstructorName(course) {
  return typeof course.teacher === "object"
    ? course.teacher?.name || "O‘qituvchi ko‘rsatilmagan"
    : "O‘qituvchi ko‘rsatilmagan";
}

export default function CourseManagement() {
  const { user, request } = useAuth();
  const isAdmin = user?.role === "admin";
  const [courses, setCourses] = useState([]);
  const [instructors, setInstructors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadCount, setReloadCount] = useState(0);
  const [instructorError, setInstructorError] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState("");
  const coverPreviewUrl = useRef("");
  const coverDialogRef = useRef(null);
  const coverPickerRef = useRef(null);
  const pendingCoverPreviewUrl = useRef("");
  const [isCoverDialogOpen, setIsCoverDialogOpen] = useState(false);
  const [isCoverDragging, setIsCoverDragging] = useState(false);
  const [pendingCoverFile, setPendingCoverFile] = useState(null);
  const [pendingCoverPreview, setPendingCoverPreview] = useState("");
  const [coverDialogError, setCoverDialogError] = useState("");
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [deleteCandidate, setDeleteCandidate] = useState("");
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    let active = true;
    getManagedCourses(request)
      .then((items) => {
        if (active) {
          setCourses(items);
          setLoadError("");
        }
      })
      .catch((error) => {
        if (active) {
          setLoadError(error.message || "Kurslarni yuklab bo‘lmadi.");
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadCount, request]);

  useEffect(() => {
    if (!isAdmin) return undefined;
    let active = true;
    getCourseInstructors(request)
      .then((items) => {
        if (active) {
          setInstructors(items);
          setInstructorError("");
        }
      })
      .catch((error) => {
        if (active) {
          setInstructorError(error.message || "O‘qituvchilar ro‘yxatini yuklab bo‘lmadi.");
        }
      });
    return () => {
      active = false;
    };
  }, [isAdmin, request]);

  useEffect(() => () => {
    if (coverPreviewUrl.current) URL.revokeObjectURL(coverPreviewUrl.current);
    if (pendingCoverPreviewUrl.current) URL.revokeObjectURL(pendingCoverPreviewUrl.current);
  }, []);

  useEffect(() => {
    const dialog = coverDialogRef.current;
    if (!isCoverDialogOpen || !dialog) return undefined;

    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [isCoverDialogOpen]);

  function selectCoverFile(file) {
    if (coverPreviewUrl.current) {
      URL.revokeObjectURL(coverPreviewUrl.current);
    }
    coverPreviewUrl.current = file ? URL.createObjectURL(file) : "";
    setCoverFile(file);
    setCoverPreview(coverPreviewUrl.current);
  }

  function clearPendingCover() {
    if (pendingCoverPreviewUrl.current) {
      URL.revokeObjectURL(pendingCoverPreviewUrl.current);
    }
    pendingCoverPreviewUrl.current = "";
    setPendingCoverFile(null);
    setPendingCoverPreview("");
  }

  function openCoverDialog() {
    clearPendingCover();
    setCoverDialogError("");
    setIsCoverDialogOpen(true);
  }

  function closeCoverDialog() {
    setIsCoverDialogOpen(false);
    setIsCoverDragging(false);
    setCoverDialogError("");
    clearPendingCover();
  }

  function stageCoverFile(file) {
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      clearPendingCover();
      setCoverDialogError("Muqova JPEG, PNG yoki WebP formatida bo‘lishi kerak.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      clearPendingCover();
      setCoverDialogError("Muqova hajmi 5 MB dan oshmasligi kerak.");
      return;
    }

    if (pendingCoverPreviewUrl.current) {
      URL.revokeObjectURL(pendingCoverPreviewUrl.current);
    }
    pendingCoverPreviewUrl.current = URL.createObjectURL(file);
    setPendingCoverFile(file);
    setPendingCoverPreview(pendingCoverPreviewUrl.current);
    setCoverDialogError("");
  }

  function applyPendingCover() {
    if (!pendingCoverFile) return;
    selectCoverFile(pendingCoverFile);
    closeCoverDialog();
  }

  function startEditing(course = null) {
    setIsFormOpen(true);
    setEditingCourse(course);
    setForm(getFormValues(course));
    selectCoverFile(null);
    setFormError("");
    setSuccessMessage("");
    setDeleteCandidate("");
  }

  function closeForm() {
    setIsFormOpen(false);
    setEditingCourse(null);
    setForm({ ...emptyForm });
    selectCoverFile(null);
    setFormError("");
  }

  function retryCourses() {
    setLoadError("");
    setIsLoading(true);
    setReloadCount((count) => count + 1);
  }

  function updateForm(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function updateModule(index, field, value) {
    setForm((current) => ({
      ...current,
      curriculum: current.curriculum.map((module, moduleIndex) => (
        moduleIndex === index ? { ...module, [field]: value } : module
      )),
    }));
  }

  function updateLesson(moduleIndex, lessonIndex, field, value) {
    setForm((current) => ({
      ...current,
      curriculum: current.curriculum.map((module, currentModuleIndex) => (
        currentModuleIndex !== moduleIndex
          ? module
          : {
              ...module,
              lessons: module.lessons.map((lesson, currentLessonIndex) => (
                currentLessonIndex === lessonIndex
                  ? { ...lesson, [field]: value }
                  : lesson
              )),
            }
      )),
    }));
  }

  function addModule() {
    setForm((current) => ({
      ...current,
      curriculum: [...current.curriculum, { title: "", description: "", lessons: [] }],
    }));
  }

  function removeModule(index) {
    setForm((current) => ({
      ...current,
      curriculum: current.curriculum.filter((_, moduleIndex) => moduleIndex !== index),
    }));
  }

  function addLesson(moduleIndex) {
    setForm((current) => ({
      ...current,
      curriculum: current.curriculum.map((module, index) => (
        index === moduleIndex
          ? {
              ...module,
              lessons: [
                ...module.lessons,
                { title: "", description: "", durationMinutes: "" },
              ],
            }
          : module
      )),
    }));
  }

  function removeLesson(moduleIndex, lessonIndex) {
    setForm((current) => ({
      ...current,
      curriculum: current.curriculum.map((module, index) => (
        index === moduleIndex
          ? {
              ...module,
              lessons: module.lessons.filter(
                (_, currentLessonIndex) => currentLessonIndex !== lessonIndex,
              ),
            }
          : module
      )),
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSaving) return;

    const courseData = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category.trim(),
      difficulty: form.difficulty,
      status: form.status,
      curriculum: form.curriculum
        .filter((module) => module.title.trim())
        .map((module) => ({
          title: module.title.trim(),
          description: module.description.trim(),
          lessons: module.lessons
            .filter((lesson) => lesson.title.trim())
            .map((lesson) => ({
              title: lesson.title.trim(),
              description: lesson.description.trim(),
              ...(lesson.durationMinutes
                ? { durationMinutes: Number(lesson.durationMinutes) }
                : {}),
            })),
        })),
      ...(isAdmin ? { instructorId: form.instructorId } : {}),
      ...(coverFile ? { coverFile } : {}),
    };

    setIsSaving(true);
    setFormError("");
    setSuccessMessage("");
    try {
      if (editingCourse) {
        await updateCourse(request, editingCourse._id, courseData);
        setSuccessMessage("Kurs ma’lumotlari saqlandi.");
      } else {
        await createCourse(request, courseData);
        setSuccessMessage("Yangi kurs yaratildi.");
      }
      closeForm();
      setIsLoading(true);
      setReloadCount((count) => count + 1);
    } catch (error) {
      setFormError(error.message || "Kursni saqlab bo‘lmadi.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(course) {
    setDeleteError("");
    try {
      await deleteCourse(request, course._id);
      setCourses((current) => current.filter((entry) => entry._id !== course._id));
      setDeleteCandidate("");
      if (editingCourse?._id === course._id) closeForm();
      setSuccessMessage("Kurs o‘chirildi.");
    } catch (error) {
      setDeleteError(error.message || "Kursni o‘chirib bo‘lmadi.");
    }
  }

  const previewImage = coverPreview || (
    editingCourse?.coverImage ? getCourseCoverImage(editingCourse) : ""
  );

  return (
    <div className="course-management-page">
      <DashboardSidebar activeItem="manage" />
      <main className="course-management-main dashboard-main">
        <header className="course-management-heading">
          <div>
            <span className="course-management-eyebrow">O‘QITUVCHI ISH JOYI</span>
            <h1>Kurslarni boshqarish</h1>
            <p>Kurs mazmuni, o‘quv dasturi va nashr holatini bir joyda boshqaring.</p>
          </div>
          <div className="course-management-heading-actions">
            <Link to="/courses">Katalogni ko‘rish <span aria-hidden="true">→</span></Link>
            <Button type="button" onClick={() => startEditing()}>
              Yangi kurs
            </Button>
          </div>
        </header>

        {successMessage && (
          <p className="course-management-success" role="status">{successMessage}</p>
        )}

        {isAdmin && instructorError && (
          <p className="course-management-error" role="alert">{instructorError}</p>
        )}

        {isFormOpen && (
          <form className="course-management-form" onSubmit={handleSubmit}>
            <div className="course-management-form-heading">
              <div>
                <span className="course-management-eyebrow">
                  {editingCourse ? "KURSNI TAHRIRLASH" : "YANGI KURS"}
                </span>
                <h2>{editingCourse ? editingCourse.title : "Kurs ma’lumotlari"}</h2>
              </div>
              <button
                type="button"
                className="course-management-text-button"
                onClick={closeForm}
              >
                Bekor qilish
              </button>
            </div>

            {formError && <p className="course-management-error" role="alert">{formError}</p>}

            <div className="course-management-form-grid">
              <label className="course-management-field">
                <span>Kurs nomi</span>
                <input
                  required
                  maxLength={120}
                  value={form.title}
                  onChange={(event) => updateForm("title", event.target.value)}
                />
              </label>

              <label className="course-management-field">
                <span>Toifa</span>
                <input
                  required
                  maxLength={60}
                  list="course-theme-options"
                  value={form.category}
                  onChange={(event) => updateForm("category", event.target.value)}
                  placeholder="Masalan: Dasturlash"
                />
                <datalist id="course-theme-options">
                  {[...new Set([
                    ...courseThemes,
                    ...courses
                      .map((course) => course.category)
                      .filter((category) => typeof category === "string" && category.trim()),
                  ])].map((theme) => (
                    <option key={theme} value={theme} />
                  ))}
                </datalist>
              </label>

              <label className="course-management-field">
                <span>Daraja</span>
                <select
                  required
                  value={form.difficulty}
                  onChange={(event) => updateForm("difficulty", event.target.value)}
                >
                  <option value="" disabled>Darajani tanlang</option>
                  <option value="beginner">Boshlang‘ich</option>
                  <option value="intermediate">O‘rta</option>
                  <option value="advanced">Yuqori</option>
                </select>
              </label>

              <label className="course-management-field">
                <span>Nashr holati</span>
                <select
                  value={form.status}
                  onChange={(event) => updateForm("status", event.target.value)}
                >
                  <option value="draft">Qoralama</option>
                  <option value="published">Nashr qilingan</option>
                </select>
              </label>

              {isAdmin && (
                <label className="course-management-field course-management-wide">
                  <span>Kurs o‘qituvchisi</span>
                  <select
                    required
                    value={form.instructorId}
                    onChange={(event) => updateForm("instructorId", event.target.value)}
                  >
                    <option value="" disabled>O‘qituvchini tanlang</option>
                    {instructors.map((instructor) => (
                      <option key={instructor._id} value={instructor._id}>
                        {instructor.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="course-management-field course-management-wide">
                <span>Qisqacha tavsif</span>
                <textarea
                  required
                  maxLength={5000}
                  rows={5}
                  value={form.description}
                  onChange={(event) => updateForm("description", event.target.value)}
                />
              </label>

              <div className="course-management-field course-management-wide">
                <span>Muqova rasmi</span>
                <div className="course-management-cover-control">
                  {previewImage && (
                    <img src={previewImage} alt="Kurs muqovasi ko‘rinishi" />
                  )}
                  <div className="course-management-cover-actions">
                    <button
                      type="button"
                      className="course-management-text-button"
                      onClick={openCoverDialog}
                    >
                      {previewImage ? "Rasmni o‘zgartirish" : "Rasm tanlash"}
                    </button>
                    <small>JPEG, PNG yoki WebP; eng ko‘pi 5 MB.</small>
                  </div>
                </div>
              </div>

              {isCoverDialogOpen && (
                <dialog
                  ref={coverDialogRef}
                  className="course-management-cover-dialog"
                  aria-labelledby="course-cover-dialog-title"
                  onCancel={(event) => {
                    event.preventDefault();
                    closeCoverDialog();
                  }}
                  onClick={(event) => {
                    if (event.target === event.currentTarget) closeCoverDialog();
                  }}
                >
                  <div className="course-management-cover-dialog-heading">
                    <div>
                      <span className="course-management-eyebrow">KURS MUQOVASI</span>
                      <h3 id="course-cover-dialog-title">Rasm yuklash</h3>
                    </div>
                    <button
                      type="button"
                      className="course-management-text-button"
                      onClick={closeCoverDialog}
                      aria-label="Oynani yopish"
                    >
                      Yopish
                    </button>
                  </div>

                  <div
                    className={`course-management-cover-dropzone${isCoverDragging ? " is-dragging" : ""}`}
                    onDragEnter={(event) => {
                      event.preventDefault();
                      setIsCoverDragging(true);
                    }}
                    onDragOver={(event) => event.preventDefault()}
                    onDragLeave={(event) => {
                      if (!event.currentTarget.contains(event.relatedTarget)) {
                        setIsCoverDragging(false);
                      }
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      setIsCoverDragging(false);
                      stageCoverFile(event.dataTransfer.files?.[0]);
                    }}
                  >
                    {pendingCoverPreview ? (
                      <img src={pendingCoverPreview} alt="Tanlangan muqova rasmi" />
                    ) : (
                      <p>Rasmni shu yerga tashlang</p>
                    )}
                    <span>yoki</span>
                    <input
                      ref={coverPickerRef}
                      className="course-management-file-input"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(event) => {
                        stageCoverFile(event.target.files?.[0]);
                        event.target.value = "";
                      }}
                    />
                    <button
                      type="button"
                      className="course-management-text-button"
                      onClick={() => coverPickerRef.current?.click()}
                    >
                      Kompyuterdan rasm tanlash
                    </button>
                    <small>JPEG, PNG yoki WebP; eng ko‘pi 5 MB.</small>
                  </div>

                  {coverDialogError && (
                    <p className="course-management-error" role="alert">
                      {coverDialogError}
                    </p>
                  )}

                  <div className="course-management-cover-dialog-actions">
                    <button
                      type="button"
                      className="course-management-text-button"
                      onClick={closeCoverDialog}
                    >
                      Bekor qilish
                    </button>
                    <Button
                      type="button"
                      disabled={!pendingCoverFile}
                      onClick={applyPendingCover}
                    >
                      Rasmni qo‘llash
                    </Button>
                  </div>
                </dialog>
              )}

              <section className="course-management-curriculum course-management-wide">
                <div className="course-management-section-heading">
                  <div>
                    <span className="course-management-eyebrow">KURS TUZILMASI</span>
                    <h3>Modullar va darslar</h3>
                  </div>
                  <button type="button" onClick={addModule}>+ Modul qo‘shish</button>
                </div>

                {form.curriculum.length === 0 && (
                  <p className="course-management-hint">
                    Kurs rejasini qo‘shish ixtiyoriy. Modul qo‘shib, ichiga darslarni kiriting.
                  </p>
                )}

                {form.curriculum.map((module, moduleIndex) => (
                  <fieldset className="course-management-module" key={moduleIndex}>
                    <legend>Modul {moduleIndex + 1}</legend>
                    <div className="course-management-module-heading">
                      <button
                        type="button"
                        className="course-management-text-button"
                        onClick={() => removeModule(moduleIndex)}
                      >
                        Modulni olib tashlash
                      </button>
                    </div>
                    <label className="course-management-field">
                      <span>Modul nomi</span>
                      <input
                        required
                        maxLength={120}
                        value={module.title}
                        onChange={(event) => updateModule(moduleIndex, "title", event.target.value)}
                      />
                    </label>
                    <label className="course-management-field">
                      <span>Modul tavsifi</span>
                      <textarea
                        rows={2}
                        maxLength={1200}
                        value={module.description}
                        onChange={(event) => updateModule(moduleIndex, "description", event.target.value)}
                      />
                    </label>

                    {module.lessons.map((lesson, lessonIndex) => (
                      <div className="course-management-lesson" key={lessonIndex}>
                        <div className="course-management-lesson-heading">
                          <strong>Dars {lessonIndex + 1}</strong>
                          <button
                            type="button"
                            className="course-management-text-button"
                            onClick={() => removeLesson(moduleIndex, lessonIndex)}
                          >
                            Olib tashlash
                          </button>
                        </div>
                        <label className="course-management-field">
                          <span>Dars nomi</span>
                          <input
                            required
                            maxLength={160}
                            value={lesson.title}
                            onChange={(event) => updateLesson(
                              moduleIndex,
                              lessonIndex,
                              "title",
                              event.target.value,
                            )}
                          />
                        </label>
                        <label className="course-management-field">
                          <span>Dars tavsifi</span>
                          <textarea
                            rows={2}
                            maxLength={1200}
                            value={lesson.description}
                            onChange={(event) => updateLesson(
                              moduleIndex,
                              lessonIndex,
                              "description",
                              event.target.value,
                            )}
                          />
                        </label>
                        <label className="course-management-field">
                          <span>Dars davomiyligi (daqiqada)</span>
                          <input
                            type="number"
                            min="1"
                            max="1440"
                            value={lesson.durationMinutes}
                            onChange={(event) => updateLesson(
                              moduleIndex,
                              lessonIndex,
                              "durationMinutes",
                              event.target.value,
                            )}
                          />
                        </label>
                      </div>
                    ))}

                    <button
                      type="button"
                      className="course-management-add-lesson"
                      onClick={() => addLesson(moduleIndex)}
                    >
                      + Dars qo‘shish
                    </button>
                  </fieldset>
                ))}
              </section>
            </div>

            <div className="course-management-form-actions">
              <Button type="submit" disabled={isSaving || (isAdmin && Boolean(instructorError))}>
                {isSaving ? "Saqlanmoqda…" : editingCourse ? "O‘zgarishlarni saqlash" : "Kurs yaratish"}
              </Button>
              <span>Rasm ixtiyoriy. Yangi kurslar qoralama holatida boshlanadi.</span>
            </div>
          </form>
        )}

        <section className="course-management-list" aria-labelledby="managed-courses-title">
          <div className="course-management-list-heading">
            <div>
              <span className="course-management-eyebrow">KURSLAR</span>
              <h2 id="managed-courses-title">Siz boshqaradigan kurslar</h2>
            </div>
            {!isLoading && !loadError && <span>{courses.length} ta kurs</span>}
          </div>

          {isLoading && <p className="course-management-state" role="status">Kurslar yuklanmoqda…</p>}
          {!isLoading && loadError && (
            <div className="course-management-state course-management-state-error" role="alert">
              <p>{loadError}</p>
              <button type="button" onClick={retryCourses}>Qayta urinish</button>
            </div>
          )}
          {!isLoading && !loadError && courses.length === 0 && (
            <div className="course-management-empty">
              <h3>Hozircha kurslar yo‘q</h3>
              <p>Birinchi kursingizni yarating va o‘quv rejasini shakllantiring.</p>
              <Button type="button" onClick={() => startEditing()}>Kurs yaratish</Button>
            </div>
          )}

          {!isLoading && !loadError && courses.length > 0 && (
            <div className="course-management-grid">
              {courses.map((course) => {
                const lessonCount = getCourseLessonCount(course);
                const isDeleting = deleteCandidate === course._id;
                return (
                  <article className="course-management-card" key={course._id}>
                    <div className="course-management-card-image">
                      <img src={getCourseCoverImage(course)} alt="" loading="lazy" />
                      <span className={`course-management-status is-${course.status || "published"}`}>
                        {course.status === "draft" ? "Qoralama" : "Nashr qilingan"}
                      </span>
                    </div>
                    <div className="course-management-card-content">
                      <div className="course-management-card-meta">
                        <span>{getLocalizedCourseCategory(course)}</span>
                        {getCourseDifficulty(course) && <span>{getCourseDifficulty(course)}</span>}
                      </div>
                      <h3>{course.title}</h3>
                      <p className="course-management-instructor">{getInstructorName(course)}</p>
                      <p className="course-management-card-description">{course.description}</p>
                      <p className="course-management-lesson-count">
                        {lessonCount == null ? "Darslar ko‘rsatilmagan" : `${lessonCount} ta dars`}
                      </p>
                      {deleteError && deleteCandidate === course._id && (
                        <p className="course-management-error" role="alert">{deleteError}</p>
                      )}
                      {isDeleting ? (
                        <div className="course-management-delete-confirm">
                          <span>Kursni butunlay o‘chirilsinmi?</span>
                          <button type="button" onClick={() => handleDelete(course)}>Ha, o‘chirish</button>
                          <button type="button" onClick={() => setDeleteCandidate("")}>Bekor</button>
                        </div>
                      ) : (
                        <div className="course-management-card-actions">
                          <button type="button" onClick={() => startEditing(course)}>
                            Tahrirlash
                          </button>
                          {course.status !== "draft" && (
                            <Link to={`/courses/${encodeURIComponent(course._id)}`}>
                              Ko‘rish
                            </Link>
                          )}
                          <button
                            type="button"
                            className="course-management-delete-button"
                            onClick={() => {
                              setDeleteError("");
                              setDeleteCandidate(course._id);
                            }}
                          >
                            O‘chirish
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
