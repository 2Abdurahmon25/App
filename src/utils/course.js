const categoryTranslations = new Map([
  ["general", "Umumiy"],
  ["technology", "Texnologiya"],
  ["design", "Dizayn"],
  ["mathematics", "Matematika"],
  ["math", "Matematika"],
  ["science", "Tabiiy fanlar"],
  ["business", "Biznes"],
  ["programming", "Dasturlash"],
  ["web development", "Veb dasturlash"],
  ["data & digital skills", "Ma’lumotlar va raqamli ko‘nikmalar"],
  ["learning & productivity", "Ta’lim va samaradorlik"],
]);

export function getLocalizedCourseCategory(course) {
  const category =
    typeof course.category === "string" ? course.category.trim() : "";
  if (!category) {
    return "Umumiy";
  }

  return categoryTranslations.get(category.toLocaleLowerCase()) || category;
}
