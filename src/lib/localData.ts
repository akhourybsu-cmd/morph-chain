// Blocked cookies and a full storage quota shouldn't interrupt a round.
// Keep unsaved keys in this tab so switching games still works.
const temporary = new Map<string, string | null>();

export const localData = {
  getItem(key: string) {
    if (temporary.has(key)) return temporary.get(key);
    try { return localStorage.getItem(key); }
    catch { return null; }
  },
  setItem(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
      temporary.delete(key);
    } catch { temporary.set(key, value); }
  },
  removeItem(key: string) {
    try {
      localStorage.removeItem(key);
      temporary.delete(key);
    } catch { temporary.set(key, null); }
  },
  isTemporary: () => temporary.size > 0,
};
