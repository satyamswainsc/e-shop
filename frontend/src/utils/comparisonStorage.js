const STORAGE_KEY = "eshop.comparison";

export function getComparisonIds() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return [];

    const parsed = JSON.parse(saved);
    return Array.isArray(parsed)
      ? [...new Set(parsed.filter((id) => typeof id === "string"))].slice(0, 2)
      : [];
  } catch (error) {
    console.warn("Unable to load comparison list", error);
    return [];
  }
}

export function saveComparisonIds(ids) {
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify([...new Set(ids)].slice(0, 2))
  );
}
