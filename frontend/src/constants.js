// Žanrai formos sąraše (select)
export const GENRES = [
  "Drama",
  "Komedija",
  "Komedija-drama",
  "Kriminalinė drama",
  "Istorinė drama",
  "Detektyvas",
  "Trileris",
  "Mokslinė fantastika",
  "Mokslinės fantastikos trileris",
  "Mokslinės fantastikos siaubo drama",
  "Siaubo",
  "Fantastinis",
  "Animacinis",
  "Dokumentinis",
];

// Žanro filtras: API ieško žodžio dalies (ILIKE), todėl "drama" randa ir "Kriminalinė drama"
export const GENRE_FILTERS = [
  { label: "Visi žanrai", value: "" },
  { label: "Drama", value: "drama" },
  { label: "Komedija", value: "komedija" },
  { label: "Mokslinė fantastika", value: "fantastik" },
  { label: "Kriminalinė", value: "kriminalin" },
  { label: "Istorinė", value: "istorin" },
  { label: "Detektyvas", value: "detektyv" },
  { label: "Trileris", value: "trileris" },
  { label: "Siaubo", value: "siaubo" },
];

export const ROLE_LABELS = { admin: "Administratorius", moderator: "Moderatorius", user: "Naudotojas" };

export function formatDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("lt-LT", { year: "numeric", month: "long", day: "numeric" });
}

export function plural(n, one, few, many) {
  // lietuviškos daugiskaitos formos: 1 serialas, 2 serialai, 10 serialų
  const n10 = n % 10, n100 = n % 100;
  if (n10 === 1 && n100 !== 11) return `${n} ${one}`;
  if (n10 >= 2 && n10 <= 9 && (n100 < 11 || n100 > 19)) return `${n} ${few}`;
  return `${n} ${many}`;
}
