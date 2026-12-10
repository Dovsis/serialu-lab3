/**
 * Serverio klaidu vertimas i lietuviu kalba.
 * API grazina anglisku pranesimu (standartas), o UI rodo naudotojui suprantama teksta.
 */
const MESSAGES = {
  "Invalid username or password": "Neteisingas vartotojo vardas arba slaptažodis.",
  "Username or email already taken": "Toks vartotojo vardas arba el. paštas jau užimtas.",
  "Insufficient permissions": "Neturite teisių šiam veiksmui.",
  "You can only edit your own reviews": "Galite redaguoti tik savo apžvalgas.",
  "You can only delete your own reviews": "Galite ištrinti tik savo apžvalgas.",
  "Series not found": "Serialas nerastas.",
  "Episode not found": "Epizodas nerastas.",
  "Review not found": "Apžvalga nerasta.",
  "User not found": "Naudotojas nerastas.",
  "Administrators cannot delete their own account": "Negalite ištrinti savo paskyros.",
  "Administrators cannot change the role of their own account": "Negalite keisti savo rolės.",
  "Malformed JSON in request body": "Netinkamas užklausos formatas.",
};

const BY_STATUS = {
  400: "Netinkama užklausa.",
  401: "Reikia prisijungti.",
  403: "Neturite teisių šiam veiksmui.",
  404: "Nerasta.",
  409: "Toks įrašas jau egzistuoja.",
  422: "Patikrinkite įvestus duomenis.",
  503: "Serveris laikinai nepasiekiamas.",
};

export function translateError(status, detail) {
  if (typeof detail === "string") {
    if (MESSAGES[detail]) return MESSAGES[detail];
    if (/already exists in this series/.test(detail)) return "Toks sezono ir epizodo numeris šiame seriale jau yra.";
  }
  return BY_STATUS[status] || "Įvyko netikėta klaida. Bandykite dar kartą.";
}

/** 422 lauko klaida (Pydantic) -> lietuviskas tekstas */
export function translateFieldError({ type, msg = "", ctx = {} }) {
  switch (type) {
    case "missing":
      return "Privalomas laukas.";
    case "string_too_short":
      return ctx.min_length === 1 ? "Laukas negali būti tuščias." : `Per trumpas: bent ${ctx.min_length} simboliai.`;
    case "string_too_long":
      return `Per ilgas: daugiausiai ${ctx.max_length} simbolių.`;
    case "greater_than_equal":
      return `Turi būti ne mažiau nei ${ctx.ge}.`;
    case "less_than_equal":
      return `Turi būti ne daugiau nei ${ctx.le}.`;
    case "int_parsing":
    case "int_type":
      return "Turi būti sveikasis skaičius.";
    case "date_from_datetime_parsing":
    case "date_parsing":
    case "date_type":
      return "Netinkama data.";
    case "string_pattern_mismatch":
      return "Netinkamas formatas.";
    case "literal_error":
      return "Netinkama reikšmė.";
    case "extra_forbidden":
      return "Šio lauko siųsti negalima.";
    case "value_error":
      if (/email/i.test(msg)) return "Netinkamas el. pašto adresas.";
      if (/letter and one digit/.test(msg)) return "Slaptažodyje turi būti bent viena raidė ir skaičius.";
      if (/too long/.test(msg)) return "Slaptažodis per ilgas.";
      if (/NUL/.test(msg)) return "Tekste yra neleistinų simbolių.";
      return "Netinkama reikšmė.";
    default:
      return "Netinkama reikšmė.";
  }
}
