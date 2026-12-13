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
          ...module,
          title: module.title || "",
          description: module.description || "",
          lessons: Array.isArray(module.lessons)
            ? module.lessons.map((lesson) => ({
                ...lesson,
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

function convertSvgToPng(file) {
  return new Promise((resolve, reject) => {
    const imageUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(imageUrl);
      if (!image.naturalWidth || !image.naturalHeight) {
        reject(new Error("SVG rasm o‘lchamini aniqlab bo‘lmadi."));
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
        reject(new Error("SVG rasmni qayta ishlash imkoni bo‘lmadi."));
        return;
      }

      try {
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => {
          if (!blob) {
            reject(new Error("SVG rasmni PNG formatiga o‘tkazib bo‘lmadi."));
            return;
          }
          resolve(new File(
            [blob],
            file.name.replace(/\.svg$/i, ".png"),
            { type: "image/png", lastModified: Date.now() },
          ));
        }, "image/png");
      } catch {
        reject(new Error("SVG rasmni PNG formatiga o‘tkazib bo‘lmadi."));
      }
    };

    image.onerror = () => {
      URL.revokeObjectURL(imageUrl);
      reject(new Error("SVG rasmni o‘qib bo‘lmadi."));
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
      setCoverDialogError("Muqova hajmi 5 MB dan oshmasligi kerak.");
      setIsCoverProcessing(false);
      return;
    }

    try {
      const isSvg = file.type === "image/svg+xml" || /\.svg$/i.test(file.name);
      const selectedFile = isSvg ? await convertSvgToPng(file) : file;
      if (requestId !== coverStageRequest.current) return;

      if (!["image/jpeg", "image/png", "image/webp"].includes(selectedFile.type)) {
        clearPendingCover();
        setCoverDialogError(
          "Muqova JPEG, PNG, WebP yoki SVG formatida bo‘lishi kerak.",
        );
        return;
      }
      if (selectedFile.size > 5 * 1024 * 1024) {
        clearPendingCover();
        setCoverDialogError("Tayyorlangan muqova hajmi 5 MB dan oshmasligi kerak.");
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
        setCoverDialogError(error.message || "Rasmni qayta ishlash imkoni bo‘lmadi.");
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
        throw new Error("Faqat HTTPS manzilidagi yoki kompyuterdagi rasmlardan foydalaning.");
      }

      const response = await fetch(imageUrl.href, {
        credentials: "omit",
        mode: "cors",
        referrerPolicy: "no-referrer",
      });
      if (!response.ok) {
        throw new Error("Tashlangan havoladagi rasmni yuklab bo‘lmadi.");
      }
      const contentLength = Number(response.headers.get("content-length"));
      if (contentLength > 5 * 1024 * 1024) {
        throw new Error("Muqova hajmi 5 MB dan oshmasligi kerak.");
      }

      const blob = await response.blob();
      if (requestId !== coverStageRequest.current) return;
      if (blob.size > 5 * 1024 * 1024) {
        throw new Error("Muqova hajmi 5 MB dan oshmasligi kerak.");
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
        throw new Error("Tashlangan havola rasm fayliga tegishli emas.");
      }

      const filename = imageUrl.pathname.split("/").pop() || "course-cover";
      await stageCoverFile(new File([blob], filename, { type: mimeType }));
    } catch (error) {
      if (requestId === coverStageRequest.current) {
        setCoverDialogError(
          error.message === "Failed to fetch"
            ? "Veb-sayt rasmini olishga ruxsat bermadi. Uni kompyuterga saqlab, fayl sifatida tanlang."
            : error.message || "Tashlangan rasmni yuklab bo‘lmadi.",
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
          ...module,
          title: module.title.trim(),
          description: module.description.trim(),
          lessons: module.lessons
            .filter((lesson) => lesson.title.trim())
            .map((lesson) => ({
              ...lesson,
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
                    <small>JPEG, PNG, WebP yoki SVG; eng ko‘pi 5 MB.</small>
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
                          setCoverDialogError(
                            "Rasm faylini yoki veb-sahifadagi rasmni tashlang. Yoki kompyuterdan tanlang.",
                          );
                        }
                      }
                    }}
                  >
                    {pendingCoverPreview ? (
                      <img src={pendingCoverPreview} alt="Tanlangan muqova rasmi" />
                    ) : (
                      <p>{isCoverProcessing ? "Rasm tayyorlanmoqda…" : "Rasmni shu yerga tashlang"}</p>
                    )}
                    <span>yoki</span>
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
                      Kompyuterdan rasm tanlash
                    </button>
                    <small>JPEG, PNG, WebP yoki SVG; eng ko‘pi 5 MB.</small>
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
                      disabled={!pendingCoverFile || isCoverProcessing}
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
                  <fieldset className="course-management-module" key={module._id || `module-${moduleIndex}`}>
                    <legend>Modul {moduleIndex + 1}</legend>
                    <div className="course-management-module-heading">
                      <div className="course-management-order-actions">
                        <button
                          type="button"
                          className="course-management-text-button"
                          disabled={isSaving || moduleIndex === 0}
                          onClick={() => moveModule(moduleIndex, -1)}
                        >
                          Yuqoriga
                        </button>
                        <button
                          type="button"
                          className="course-management-text-button"
                          disabled={isSaving || moduleIndex === form.curriculum.length - 1}
                          onClick={() => moveModule(moduleIndex, 1)}
                        >
                          Pastga
                        </button>
                      </div>
                      <button
                        type="button"
                        className="course-management-text-button"
                        disabled={isSaving}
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
                      <div className="course-management-lesson" key={lesson._id || `lesson-${moduleIndex}-${lessonIndex}`}>
                        <div className="course-management-lesson-heading">
                          <strong>Dars {lessonIndex + 1}</strong>
                          <div className="course-management-order-actions">
                            <button
                              type="button"
                              className="course-management-text-button"
                              disabled={isSaving || lessonIndex === 0}
                              onClick={() => moveLesson(moduleIndex, lessonIndex, -1)}
                            >
                              Yuqoriga
                            </button>
                            <button
                              type="button"
                              className="course-management-text-button"
                              disabled={isSaving || lessonIndex === module.lessons.length - 1}
                              onClick={() => moveLesson(moduleIndex, lessonIndex, 1)}
                            >
                              Pastga
                            </button>
                          </div>
                          <button
                            type="button"
                            className="course-management-text-button"
                            disabled={isSaving}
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
                const instructorName = getInstructorName(course);
                const firstModuleTitle = course.curriculum?.[0]?.title || course.title;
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
                          {lessonCount == null ? "Darslar ko‘rsatilmagan" : `${lessonCount} ta dars`}
                        </span>
                        {getCourseDifficulty(course) && (
                          <span>
                            <svg viewBox="0 0 16 16" aria-hidden="true">
                              <path d="M2.5 13.25V9.5h2.25v3.75zM6.875 13.25V6.25h2.25v7zM11.25 13.25V2.75h2.25v10.5z" />
                            </svg>
                            {getCourseDifficulty(course)} daraja
                          </span>
                        )}
                      </div>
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
                            <svg viewBox="0 0 16 16" aria-hidden="true">
                              <path d="m10.75 2.25 3 3-8.5 8.5-3.5.75.75-3.5zM9.25 3.75l3 3M2.5 14h11" />
                            </svg>
                            Tahrirlash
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
                            O‘chirish
                          </button>
                          <details className="course-management-card-menu">
                            <summary aria-label={`${course.title} kursi uchun qo‘shimcha amallar`}>
                              <span aria-hidden="true">…</span>
                            </summary>
                            <div>
                              {course.status !== "draft" ? (
                                <Link to={`/courses/${encodeURIComponent(course._id)}`}>
                                  Kursni ko‘rish
                                </Link>
                              ) : (
                                <span>Qoralama nashr qilinmagan</span>
                              )}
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
