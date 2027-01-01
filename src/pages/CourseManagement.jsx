import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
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
import usePreferences from "../context/usePreferences.js";
import {
  getCourseCoverImage,
  getCourseDifficulty,
  getCourseLessonCount,
  getLocalizedCourseCategory,
} from "../utils/course.js";
import "./CourseManagement.css";

const emptyTranslations = {
  uz: { title: "", description: "" },
  ru: { title: "", description: "" },
  en: { title: "", description: "" },
};

const emptyForm = {
  title: "",
  description: "",
  category: "",
  difficulty: "",
  status: "draft",
  curriculum: [],
  instructorId: "",
  translations: emptyTranslations,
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
          ...module,
          title: module.title || "",
          description: module.description || "",
          lessons: Array.isArray(module.lessons)
            ? module.lessons.map((lesson) => ({
                ...lesson,
                title: lesson.title || "",
                description: lesson.description || "",
                durationMinutes: lesson.durationMinutes || "",
                status: lesson.status || "draft",
                isFreePreview: lesson.isFreePreview === true,
              }))
            : [],
        }))
      : [],
    instructorId: teacherId || "",
    translations: {
      uz: {
        title: course.translations?.uz?.title || "",
        description: course.translations?.uz?.description || "",
      },
      ru: {
        title: course.translations?.ru?.title || "",
        description: course.translations?.ru?.description || "",
      },
      en: {
        title: course.translations?.en?.title || "",
        description: course.translations?.en?.description || "",
      },
    },
  };
}

function getInstructorName(course, t) {
  return typeof course.teacher === "object"
    ? course.teacher?.name || t("admin.notSpecifiedTeacher")
    : t("admin.notSpecifiedTeacher");
}

function convertSvgToPng(file, t) {
  return new Promise((resolve, reject) => {
    const imageUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(imageUrl);
      if (!image.naturalWidth || !image.naturalHeight) {
        reject(new Error(t("courseManagement.svgDimensionsFailed")));
        return;
      }

      const scale = Math.min(
        1,
        1600 / Math.max(image.naturalWidth, image.naturalHeight),
      );
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error(t("courseManagement.svgProcessFailed")));
        return;
      }

      try {
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => {
          if (!blob) {
            reject(new Error(t("courseManagement.svgConvertFailed")));
            return;
          }
          resolve(new File(
            [blob],
            file.name.replace(/\.svg$/i, ".png"),
            { type: "image/png", lastModified: Date.now() },
          ));
        }, "image/png");
      } catch {
        reject(new Error(t("courseManagement.svgConvertFailed")));
      }
    };

    image.onerror = () => {
      URL.revokeObjectURL(imageUrl);
      reject(new Error(t("courseManagement.svgReadFailed")));
    };
    image.src = imageUrl;
  });
}

function getDroppedImageSource(dataTransfer) {
  const html = dataTransfer.getData("text/html");
  if (html) {
    const imageSource = new DOMParser()
      .parseFromString(html, "text/html")
      .querySelector("img")
      ?.getAttribute("src");
    if (imageSource) return imageSource;
  }

  const uri = dataTransfer.getData("text/uri-list")
    .split(/\r?\n/)
    .find((line) => line && !line.startsWith("#"));
  return uri || dataTransfer.getData("text/plain").trim();
}

export default function CourseManagement() {
  const { user, request } = useAuth();
  const { t } = usePreferences();
  const [searchParams] = useSearchParams();
  const editCourseParam = searchParams.get("edit") || "";
  const didAutoOpenRef = useRef("");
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
  const coverStageRequest = useRef(0);
  const [isCoverDialogOpen, setIsCoverDialogOpen] = useState(false);
  const [isCoverDragging, setIsCoverDragging] = useState(false);
  const [isCoverProcessing, setIsCoverProcessing] = useState(false);
  const [pendingCoverFile, setPendingCoverFile] = useState(null);
  const [pendingCoverPreview, setPendingCoverPreview] = useState("");
  const [coverDialogError, setCoverDialogError] = useState("");
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isPublishingAll, setIsPublishingAll] = useState(false);
  const [publishError, setPublishError] = useState("");
  const [deleteCandidate, setDeleteCandidate] = useState("");
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    let active = true;
    getManagedCourses(request)
      .then((items) => {
        if (active) {
          setCourses(items);
          setLoadError("");
          if (editCourseParam && didAutoOpenRef.current !== editCourseParam) {
            const match = items.find((item) => String(item._id) === String(editCourseParam));
            if (match) {
              didAutoOpenRef.current = editCourseParam;
              setIsFormOpen(true);
              setEditingCourse(match);
              setForm(getFormValues(match));
              setFormError("");
              setSuccessMessage("");
              setDeleteCandidate("");
            }
          }
        }
      })
      .catch((error) => {
        if (active) {
          setLoadError(error.message || t("courseManagement.loadFailed"));
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadCount, request, t, editCourseParam]);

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
          setInstructorError(error.message || t("admin.listFailed"));
        }
      });
    return () => {
      active = false;
    };
  }, [isAdmin, request, t]);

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
    coverStageRequest.current += 1;
    setIsCoverDialogOpen(false);
    setIsCoverDragging(false);
    setIsCoverProcessing(false);
    setCoverDialogError("");
    clearPendingCover();
  }

  async function stageCoverFile(file) {
    if (!file) return;

    const requestId = ++coverStageRequest.current;
    setIsCoverProcessing(true);
    setCoverDialogError("");
    clearPendingCover();
    if (file.size > 5 * 1024 * 1024) {
      setCoverDialogError(t("courseManagement.coverTooLarge"));
      setIsCoverProcessing(false);
      return;
    }

    try {
      const isSvg = file.type === "image/svg+xml" || /\.svg$/i.test(file.name);
      const selectedFile = isSvg ? await convertSvgToPng(file, t) : file;
      if (requestId !== coverStageRequest.current) return;

      if (!["image/jpeg", "image/png", "image/webp"].includes(selectedFile.type)) {
        clearPendingCover();
        setCoverDialogError(
          t("courseManagement.invalidCoverFormat"),
        );
        return;
      }
      if (selectedFile.size > 5 * 1024 * 1024) {
        clearPendingCover();
        setCoverDialogError(t("courseManagement.preparedCoverTooLarge"));
        return;
      }

      if (pendingCoverPreviewUrl.current) {
        URL.revokeObjectURL(pendingCoverPreviewUrl.current);
      }
      pendingCoverPreviewUrl.current = URL.createObjectURL(selectedFile);
      setPendingCoverFile(selectedFile);
      setPendingCoverPreview(pendingCoverPreviewUrl.current);
      setCoverDialogError("");
    } catch (error) {
      if (requestId === coverStageRequest.current) {
        clearPendingCover();
        setCoverDialogError(error.message || t("courseManagement.uploadImageFailed"));
      }
    } finally {
      if (requestId === coverStageRequest.current) {
        setIsCoverProcessing(false);
      }
    }
  }

  async function stageDroppedImageSource(source) {
    const requestId = ++coverStageRequest.current;
    setIsCoverProcessing(true);
    setCoverDialogError("");
    clearPendingCover();

    try {
      const imageUrl = new URL(source, window.location.href);
      if (imageUrl.protocol !== "https:" && imageUrl.origin !== window.location.origin) {
        throw new Error(t("courseManagement.unsafeImageSource"));
      }

      const response = await fetch(imageUrl.href, {
        credentials: "omit",
        mode: "cors",
        referrerPolicy: "no-referrer",
      });
      if (!response.ok) {
        throw new Error(t("courseManagement.downloadDroppedImageFailed"));
      }
      const contentLength = Number(response.headers.get("content-length"));
      if (contentLength > 5 * 1024 * 1024) {
        throw new Error(t("courseManagement.coverTooLarge"));
      }

      const blob = await response.blob();
      if (requestId !== coverStageRequest.current) return;
      if (blob.size > 5 * 1024 * 1024) {
        throw new Error(t("courseManagement.coverTooLarge"));
      }

      const extension = imageUrl.pathname.split(".").pop()?.toLowerCase();
      const fallbackTypes = {
        jpg: "image/jpeg",
        jpeg: "image/jpeg",
        png: "image/png",
        webp: "image/webp",
        svg: "image/svg+xml",
      };
      const responseType = blob.type.split(";")[0];
      const mimeType = responseType.startsWith("image/")
        ? responseType
        : fallbackTypes[extension];
      if (!mimeType?.startsWith("image/")) {
        throw new Error(t("courseManagement.notImage"));
      }

      const filename = imageUrl.pathname.split("/").pop() || "course-cover";
      await stageCoverFile(new File([blob], filename, { type: mimeType }));
    } catch (error) {
      if (requestId === coverStageRequest.current) {
        setCoverDialogError(
          error.message === "Failed to fetch"
            ? t("courseManagement.websiteImageBlocked")
            : error.message || t("courseManagement.droppedImageFailed"),
        );
        setIsCoverProcessing(false);
      }
    }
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

  function moveModule(index, direction) {
    setForm((current) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= current.curriculum.length) return current;
      const curriculum = [...current.curriculum];
      [curriculum[index], curriculum[targetIndex]] = [curriculum[targetIndex], curriculum[index]];
      return { ...current, curriculum };
    });
  }

  function moveLesson(moduleIndex, lessonIndex, direction) {
    setForm((current) => ({
      ...current,
      curriculum: current.curriculum.map((module, index) => {
        if (index !== moduleIndex) return module;
        const targetIndex = lessonIndex + direction;
        if (targetIndex < 0 || targetIndex >= module.lessons.length) return module;
        const lessons = [...module.lessons];
        [lessons[lessonIndex], lessons[targetIndex]] = [lessons[targetIndex], lessons[lessonIndex]];
        return { ...module, lessons };
      }),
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
                {
                  title: "",
                  description: "",
                  durationMinutes: "",
                  status: "draft",
                  isFreePreview: false,
                },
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

  function publishAllLessons() {
    setForm((current) => ({
      ...current,
      curriculum: current.curriculum.map((module) => ({
        ...module,
        lessons: module.lessons.map((lesson) => ({
          ...lesson,
          status: "published",
        })),
      })),
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSaving) return;

    const cleanTranslations = {};
    for (const code of ["uz", "ru", "en"]) {
      const trTitle = form.translations?.[code]?.title?.trim() || "";
      const trDesc = form.translations?.[code]?.description?.trim() || "";
      if (trTitle || trDesc) {
        cleanTranslations[code] = {
          ...(trTitle ? { title: trTitle } : {}),
          ...(trDesc ? { description: trDesc } : {}),
        };
      }
    }

    const courseData = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category.trim(),
      difficulty: form.difficulty,
      status: form.status,
      translations: cleanTranslations,
      curriculum: form.curriculum
        .filter((module) => module.title.trim())
        .map((module) => ({
          ...module,
          title: module.title.trim(),
          description: module.description.trim(),
          lessons: module.lessons
            .filter((lesson) => lesson.title.trim())
            .map((lesson) => ({
              ...lesson,
              title: lesson.title.trim(),
              description: lesson.description.trim(),
              durationMinutes: lesson.durationMinutes === ""
                || lesson.durationMinutes == null
                ? null
                : Number(lesson.durationMinutes),
              status: lesson.status || "draft",
              isFreePreview: lesson.isFreePreview === true,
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
        setSuccessMessage(t("courseManagement.saved"));
      } else {
        await createCourse(request, courseData);
        setSuccessMessage(t("courseManagement.created"));
      }
      closeForm();
      setIsLoading(true);
      setReloadCount((count) => count + 1);
    } catch (error) {
      setFormError(error.message || t("courseManagement.saveFailed"));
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
      setSuccessMessage(t("courseManagement.deleted"));
    } catch (error) {
      setDeleteError(error.message || t("courseManagement.deleteFailed"));
    }
  }

  async function handlePublishAll() {
    const drafts = courses.filter((course) => course.status === "draft");
    if (!drafts.length || isPublishingAll) return;

    setIsPublishingAll(true);
    setPublishError("");
    setSuccessMessage("");
    let failed = false;
    for (const course of drafts) {
      try {
        await updateCourse(request, course._id, { status: "published" });
      } catch {
        failed = true;
      }
    }

    setIsLoading(true);
    setReloadCount((count) => count + 1);
    setIsPublishingAll(false);
    if (failed) {
      setPublishError(t("courseManagement.publishSomeFailed"));
    } else {
      setSuccessMessage(t("courseManagement.publishedAll"));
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
            <span className="course-management-eyebrow">{t("courseManagement.workspace")}</span>
            <h1>{t("courseManagement.title")}</h1>
            <p>{t("courseManagement.curriculumDescription")}</p>
          </div>
          <div className="course-management-heading-actions">
            <Link to="/courses">{t("courseManagement.viewCatalog")} <span aria-hidden="true">→</span></Link>
            <Button type="button" onClick={() => startEditing()}>
              {t("courseManagement.newCourse")}
            </Button>
          </div>
        </header>

        {successMessage && (
          <p className="course-management-success" role="status">{successMessage}</p>
        )}
        {publishError && (
          <p className="course-management-error" role="alert">{publishError}</p>
        )}

        {isAdmin && instructorError && (
          <p className="course-management-error" role="alert">{instructorError}</p>
        )}

        {isFormOpen && (
          <form className="course-management-form" onSubmit={handleSubmit}>
            <div className="course-management-form-heading">
              <div>
                <span className="course-management-eyebrow">
                  {editingCourse ? t("courseManagement.editCourse") : t("courseManagement.newCourse")}
                </span>
                <h2>{editingCourse ? editingCourse.title : t("courseManagement.formData")}</h2>
              </div>
              <button
                type="button"
                className="course-management-text-button"
                onClick={closeForm}
              >
                {t("courseManagement.cancel")}
              </button>
            </div>

            {editingCourse && (
              <div className="course-studio-bar" aria-label="Kurs studiyasi tezkor havolalari">
                <div className="course-studio-stats">
                  <span>{getCourseLessonCount(editingCourse)} dars</span>
                  <span>•</span>
                  <span>{editingCourse.enrolledCount ?? 0} o‘quvchi</span>
                  <span>•</span>
                  <span>{editingCourse.status === "published" ? "Nashr qilingan" : "Qoralama"}</span>
                </div>
                <div className="course-studio-links">
                  <Link className="btn btn-secondary" to={`/courses/${editingCourse._id}`}>
                    Kursni ko‘rish (Preview)
                  </Link>
                  <Link className="btn btn-secondary" to="/teacher/learning-tools">
                    Testlar boshqaruvi
                  </Link>
                  <Link className="btn btn-secondary" to="/teacher/students">
                    O‘quvchilar
                  </Link>
                </div>
              </div>
            )}

            {formError && <p className="course-management-error" role="alert">{formError}</p>}

            <div className="course-management-form-grid">
              <label className="course-management-field">
                <span>{t("courseManagement.titleField")}</span>
                <input
                  required
                  maxLength={120}
                  value={form.title}
                  onChange={(event) => updateForm("title", event.target.value)}
                />
              </label>

              <label className="course-management-field">
                <span>{t("courseManagement.categoryField")}</span>
                <input
                  required
                  maxLength={60}
                  list="course-theme-options"
                  value={form.category}
                  onChange={(event) => updateForm("category", event.target.value)}
                  placeholder={t("courseManagement.categoryPlaceholder")}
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
                <span>{t("courseManagement.difficulty")}</span>
                <select
                  required
                  value={form.difficulty}
                  onChange={(event) => updateForm("difficulty", event.target.value)}
                >
                  <option value="" disabled>{t("courseManagement.chooseDifficulty")}</option>
                  <option value="beginner">{t("course.difficulty.beginner")}</option>
                  <option value="intermediate">{t("course.difficulty.intermediate")}</option>
                  <option value="advanced">{t("course.difficulty.advanced")}</option>
                </select>
              </label>

              <label className="course-management-field">
                <span>{t("courseManagement.publishStatus")}</span>
                <select
                  value={form.status}
                  onChange={(event) => updateForm("status", event.target.value)}
                >
                  <option value="draft">{t("courseManagement.draft")}</option>
                  <option value="published">{t("courseManagement.published")}</option>
                </select>
              </label>

              {isAdmin && (
                <label className="course-management-field course-management-wide">
                  <span>{t("courseManagement.instructor")}</span>
                  <select
                    required
                    value={form.instructorId}
                    onChange={(event) => updateForm("instructorId", event.target.value)}
                  >
                    <option value="" disabled>{t("courseManagement.chooseInstructor")}</option>
                    {instructors.map((instructor) => (
                      <option key={instructor._id} value={instructor._id}>
                        {instructor.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="course-management-field course-management-wide">
                <span>{t("courseManagement.shortDescription")}</span>
                <textarea
                  required
                  maxLength={5000}
                  rows={5}
                  value={form.description}
                  onChange={(event) => updateForm("description", event.target.value)}
                />
              </label>

              <fieldset className="course-management-field course-management-wide course-translations-fieldset">
                <legend>{t("courseManagement.translationsTitle")}</legend>
                <p className="course-translations-hint">{t("courseManagement.translationsHint")}</p>
                <div className="course-translations-grid">
                  {[["uz", "O‘zbekcha"], ["ru", "Русский"], ["en", "English"]].map(([code, label]) => (
                    <div key={code} className="course-translation-col">
                      <strong>{label} ({code.toUpperCase()})</strong>
                      <label>
                        <span>{t("courseManagement.translationTitleLabel")}</span>
                        <input
                          maxLength={120}
                          value={form.translations?.[code]?.title || ""}
                          onChange={(event) => {
                            const val = event.target.value;
                            setForm((current) => ({
                              ...current,
                              translations: {
                                ...current.translations,
                                [code]: { ...current.translations?.[code], title: val },
                              },
                            }));
                          }}
                        />
                      </label>
                      <label>
                        <span>{t("courseManagement.translationDescriptionLabel")}</span>
                        <textarea
                          rows={2}
                          maxLength={5000}
                          value={form.translations?.[code]?.description || ""}
                          onChange={(event) => {
                            const val = event.target.value;
                            setForm((current) => ({
                              ...current,
                              translations: {
                                ...current.translations,
                                [code]: { ...current.translations?.[code], description: val },
                              },
                            }));
                          }}
                        />
                      </label>
                    </div>
                  ))}
                </div>
              </fieldset>

              <div className="course-management-field course-management-wide">
                <span>{t("courseManagement.coverImage")}</span>
                <div className="course-management-cover-control">
                  {previewImage && (
                    <img src={previewImage} alt={t("courseManagement.coverAlt")} />
                  )}
                  <div className="course-management-cover-actions">
                    <button
                      type="button"
                      className="course-management-text-button"
                      onClick={openCoverDialog}
                    >
                      {previewImage ? t("courseManagement.changeImage") : t("courseManagement.chooseImage")}
                    </button>
                    <small>{t("courseManagement.coverHint")}</small>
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
                      <span className="course-management-eyebrow">{t("courseManagement.coverImage")}</span>
                      <h3 id="course-cover-dialog-title">{t("courseManagement.uploadImage")}</h3>
                    </div>
                    <button
                      type="button"
                      className="course-management-text-button"
                      onClick={closeCoverDialog}
                      aria-label={t("courseManagement.close")}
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
                      const droppedFile = event.dataTransfer.files?.[0]
                        || Array.from(event.dataTransfer.items || [])
                          .find((item) => item.kind === "file")
                          ?.getAsFile();
                      if (droppedFile) {
                        stageCoverFile(droppedFile);
                      } else {
                        const imageSource = getDroppedImageSource(event.dataTransfer);
                        if (imageSource) {
                          stageDroppedImageSource(imageSource);
                        } else {
                          setCoverDialogError(t("courseManagement.dropImageError"));
                        }
                      }
                    }}
                  >
                    {pendingCoverPreview ? (
                      <img src={pendingCoverPreview} alt={t("courseManagement.selectedCoverAlt")} />
                    ) : (
                      <p>{isCoverProcessing
                        ? t("courseManagement.loadingImage")
                        : t("courseManagement.dropImage")}</p>
                    )}
                    <span>{t("courseManagement.or")}</span>
                    <input
                      ref={coverPickerRef}
                      className="course-management-file-input"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/svg+xml,.svg"
                      onChange={(event) => {
                        stageCoverFile(event.target.files?.[0]);
                        event.target.value = "";
                      }}
                    />
                    <button
                      type="button"
                      className="course-management-text-button"
                      onClick={() => coverPickerRef.current?.click()}
                      disabled={isCoverProcessing}
                    >
                      {t("courseManagement.chooseFromComputer")}
                    </button>
                    <small>{t("courseManagement.coverHint")}</small>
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
                      {t("courseManagement.cancel")}
                    </button>
                    <Button
                      type="button"
                      disabled={!pendingCoverFile || isCoverProcessing}
                      onClick={applyPendingCover}
                    >
                      {t("courseManagement.applyImage")}
                    </Button>
                  </div>
                </dialog>
              )}

              <section className="course-management-curriculum course-management-wide">
                <div className="course-management-section-heading">
                  <div>
                    <span className="course-management-eyebrow">{t("courseManagement.curriculum")}</span>
                    <h3>{t("courseManagement.modulesLessons")}</h3>
                  </div>
                  <div className="course-management-order-actions">
                    <button type="button" onClick={publishAllLessons}>
                      {t("courseManagement.publishAllLessons")}
                    </button>
                    <button type="button" onClick={addModule}>
                      {t("courseManagement.addModule")}
                    </button>
                  </div>
                </div>

                {form.curriculum.length === 0 && (
                  <p className="course-management-hint">
                    {t("courseManagement.optionalCurriculum")}
                  </p>
                )}

                {form.curriculum.map((module, moduleIndex) => (
                  <fieldset className="course-management-module" key={module._id || `module-${moduleIndex}`}>
                    <legend>{t("courseManagement.module")} {moduleIndex + 1}</legend>
                    <div className="course-management-module-heading">
                      <div className="course-management-order-actions">
                        <button
                          type="button"
                          className="course-management-text-button"
                          disabled={isSaving || moduleIndex === 0}
                          onClick={() => moveModule(moduleIndex, -1)}
                        >
                          {t("courseManagement.up")}
                        </button>
                        <button
                          type="button"
                          className="course-management-text-button"
                          disabled={isSaving || moduleIndex === form.curriculum.length - 1}
                          onClick={() => moveModule(moduleIndex, 1)}
                        >
                          {t("courseManagement.down")}
                        </button>
                      </div>
                      <button
                        type="button"
                        className="course-management-text-button"
                        disabled={isSaving}
                        onClick={() => removeModule(moduleIndex)}
                      >
                        {t("courseManagement.removeModule")}
                      </button>
                    </div>
                    <label className="course-management-field">
                      <span>{t("courseManagement.moduleName")}</span>
                      <input
                        required
                        maxLength={120}
                        value={module.title}
                        onChange={(event) => updateModule(moduleIndex, "title", event.target.value)}
                      />
                    </label>
                    <label className="course-management-field">
                      <span>{t("courseManagement.moduleDescription")}</span>
                      <textarea
                        rows={2}
                        maxLength={1200}
                        value={module.description}
                        onChange={(event) => updateModule(moduleIndex, "description", event.target.value)}
                      />
                    </label>

                    {module.lessons.map((lesson, lessonIndex) => (
                      <div className="course-management-lesson" key={lesson._id || `lesson-${moduleIndex}-${lessonIndex}`}>
                        <div className="course-management-lesson-heading">
                          <strong>{t("courseManagement.lesson")} {lessonIndex + 1}</strong>
                          <span className={`course-management-status is-${lesson.status || "draft"} course-management-lesson-status`}>
                            {lesson.status === "published"
                              ? t("courseManagement.published")
                              : t("courseManagement.draft")}
                          </span>
                          <label className="course-management-lesson-status-select">
                            <span>{t("courseManagement.lessonStatus")}</span>
                            <select
                              value={lesson.status || "draft"}
                              onChange={(event) => updateLesson(
                                moduleIndex,
                                lessonIndex,
                                "status",
                                event.target.value,
                              )}
                            >
                              <option value="draft">{t("courseManagement.draft")}</option>
                              <option value="published">{t("courseManagement.published")}</option>
                            </select>
                          </label>
                          <div className="course-management-order-actions">
                            <button
                              type="button"
                              className="course-management-text-button"
                              disabled={isSaving || lessonIndex === 0}
                              onClick={() => moveLesson(moduleIndex, lessonIndex, -1)}
                            >
                              {t("courseManagement.up")}
                            </button>
                            <button
                              type="button"
                              className="course-management-text-button"
                              disabled={isSaving || lessonIndex === module.lessons.length - 1}
                              onClick={() => moveLesson(moduleIndex, lessonIndex, 1)}
                            >
                              {t("courseManagement.down")}
                            </button>
                          </div>
                          <button
                            type="button"
                            className="course-management-text-button"
                            disabled={isSaving}
                            onClick={() => removeLesson(moduleIndex, lessonIndex)}
                          >
                            {t("courseManagement.removeLesson")}
                          </button>
                        </div>
                        <label className="course-management-field">
                          <span>{t("courseManagement.lessonName")}</span>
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
                          <span>{t("courseManagement.lessonDescription")}</span>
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
                          <span>{t("courseManagement.lessonDuration")}</span>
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
                        <label className="course-management-checkbox">
                          <input
                            type="checkbox"
                            checked={lesson.isFreePreview === true}
                            onChange={(event) => updateLesson(
                              moduleIndex,
                              lessonIndex,
                              "isFreePreview",
                              event.target.checked,
                            )}
                          />
                          <span>{t("courseManagement.freePreview")}</span>
                        </label>
                      </div>
                    ))}

                    <button
                      type="button"
                      className="course-management-add-lesson"
                      onClick={() => addLesson(moduleIndex)}
                    >
                      {t("courseManagement.addLesson")}
                    </button>
                  </fieldset>
                ))}
              </section>
            </div>

            <div className="course-management-form-actions">
              <Button type="submit" disabled={isSaving || (isAdmin && Boolean(instructorError))}>
                {isSaving
                  ? t("courseManagement.saving")
                  : editingCourse
                    ? t("courseManagement.saveChanges")
                    : t("courseManagement.createCourse")}
              </Button>
              <span>{t("courseManagement.draftHint")}</span>
            </div>
          </form>
        )}

        <section className="course-management-list" aria-labelledby="managed-courses-title">
          <div className="course-management-list-heading">
            <div>
              <span className="course-management-eyebrow">{t("courseManagement.courses")}</span>
              <h2 id="managed-courses-title">{t("courseManagement.managedCourses")}</h2>
            </div>
            {!isLoading && !loadError && (
              <div className="course-management-list-actions">
                <span>{courses.length} {t("courseManagement.courseCount")}</span>
                {courses.some((course) => course.status === "draft") && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handlePublishAll}
                    disabled={isPublishingAll}
                  >
                    {isPublishingAll
                      ? t("courseManagement.publishingAll")
                      : t("courseManagement.publishAll")}
                  </Button>
                )}
              </div>
            )}
          </div>

          {isLoading && <p className="course-management-state" role="status">{t("courseManagement.loading")}</p>}
          {!isLoading && loadError && (
            <div className="course-management-state course-management-state-error" role="alert">
              <p>{loadError}</p>
              <button type="button" onClick={retryCourses}>{t("catalog.retry")}</button>
            </div>
          )}
          {!isLoading && !loadError && courses.length === 0 && (
            <div className="course-management-empty">
              <h3>{t("courseManagement.noCoursesTitle")}</h3>
              <p>{t("courseManagement.noCoursesText")}</p>
              <Button type="button" onClick={() => startEditing()}>{t("courseManagement.createCourse")}</Button>
            </div>
          )}

          {!isLoading && !loadError && courses.length > 0 && (
            <div className="course-management-grid">
              {courses.map((course) => {
                const lessonCount = getCourseLessonCount(course);
                const isDeleting = deleteCandidate === course._id;
                const instructorName = getInstructorName(course, t);
                const firstModuleTitle = course.curriculum?.[0]?.title || course.title;
                return (
                  <article className="course-management-card" key={course._id}>
                    <div className="course-management-card-image">
                      <img src={getCourseCoverImage(course)} alt="" loading="lazy" />
                      <span className={`course-management-status is-${course.status || "published"}`}>
                        {course.status === "draft"
                          ? t("courseManagement.draft")
                          : t("courseManagement.published")}
                      </span>
                    </div>
                    <div className="course-management-card-content">
                      <div className="course-management-card-meta">
                        <span>{getLocalizedCourseCategory(course, t)}</span>
                        {getCourseDifficulty(course, t) && <span>{getCourseDifficulty(course, t)}</span>}
                      </div>
                      <h3>{course.title}</h3>
                      <p className="course-management-instructor">
                        <span className="course-management-instructor-avatar" aria-hidden="true">
                          {instructorName.trim().charAt(0).toLocaleUpperCase()}
                        </span>
                        <span>{instructorName}</span>
                      </p>
                      <p className="course-management-card-description">{course.description}</p>
                      <div className="course-management-card-course">
                        <svg viewBox="0 0 16 16" aria-hidden="true">
                          <path d="M2.5 3.25h4.25a2 2 0 0 1 2 2v7.5a2 2 0 0 0-2-2H2.5zM13.5 3.25H9.25a2 2 0 0 0-2 2v7.5a2 2 0 0 1 2-2h4.25z" />
                        </svg>
                        <span>{firstModuleTitle}</span>
                      </div>
                      <div className="course-management-card-stats">
                        <span>
                          <svg viewBox="0 0 16 16" aria-hidden="true">
                            <circle cx="8" cy="8" r="5.75" />
                            <path d="M8 4.5v3.75l2.5 1.5" />
                          </svg>
                          {lessonCount == null
                            ? t("courseManagement.noLessons")
                            : `${lessonCount} ${t("courseManagement.lessonCount")}`}
                        </span>
                        {getCourseDifficulty(course, t) && (
                          <span>
                            <svg viewBox="0 0 16 16" aria-hidden="true">
                              <path d="M2.5 13.25V9.5h2.25v3.75zM6.875 13.25V6.25h2.25v7zM11.25 13.25V2.75h2.25v10.5z" />
                            </svg>
                            {getCourseDifficulty(course, t)} {t("courseManagement.level")}
                          </span>
                        )}
                      </div>
                      {deleteError && deleteCandidate === course._id && (
                        <p className="course-management-error" role="alert">{deleteError}</p>
                      )}
                      {isDeleting ? (
                        <div className="course-management-delete-confirm">
                          <span>{t("courseManagement.deleteConfirm")}</span>
                          <button type="button" onClick={() => handleDelete(course)}>{t("courseManagement.confirmDelete")}</button>
                          <button type="button" onClick={() => setDeleteCandidate("")}>{t("courseManagement.cancel")}</button>
                        </div>
                      ) : (
                        <div className="course-management-card-actions">
                          <button type="button" onClick={() => startEditing(course)}>
                            <svg viewBox="0 0 16 16" aria-hidden="true">
                              <path d="m10.75 2.25 3 3-8.5 8.5-3.5.75.75-3.5zM9.25 3.75l3 3M2.5 14h11" />
                            </svg>
                            {t("courseManagement.edit")}
                          </button>
                          <button
                            type="button"
                            className="course-management-delete-button"
                            onClick={() => {
                              setDeleteError("");
                              setDeleteCandidate(course._id);
                            }}
                          >
                            <svg viewBox="0 0 16 16" aria-hidden="true">
                              <path d="M2.75 4.25h10.5M6 4.25V2.5h4v1.75m-6.25 0 .5 9.25h6.5l.5-9.25M6.5 6.5v4.75m3-4.75v4.75" />
                            </svg>
                            {t("courseManagement.delete")}
                          </button>
                          <details className="course-management-card-menu">
                            <summary aria-label={`${course.title} ${t("courseManagement.moreActions")}`}>
                              <span aria-hidden="true">…</span>
                            </summary>
                            <div>
                              <Link to={`/courses/${encodeURIComponent(course._id)}`}>
                                {t("courseManagement.preview")}
                              </Link>
                            </div>
                          </details>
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
