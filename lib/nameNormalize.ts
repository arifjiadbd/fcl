// Shared name normalization helper for FCL Digital Archive.
// Strips Latin diacritics (e.g. "Akásh" -> "Akash", "Aḱash" -> "Akash"),
// stylized Unicode letters, and zero-width characters so player lookup,
// photos, scorecards, and GlobalSearch always resolve accurately.

const DIACRITIC_MAP: Record<string, string> = {
  à: "a", á: "a", â: "a", ã: "a", ä: "a", å: "a", ā: "a", ă: "a", ą: "a",
  è: "e", é: "e", ê: "e", ë: "e", ē: "e", ĕ: "e", ė: "e", ę: "e", ě: "e",
  ì: "i", í: "i", î: "i", ï: "i", ī: "i", ĭ: "i", į: "i",
  ò: "o", ó: "o", ô: "o", õ: "o", ö: "o", ø: "o", ō: "o", ő: "o",
  ù: "u", ú: "u", û: "u", ü: "u", ū: "u", ŭ: "u", ů: "u", ű: "u", ų: "u",
  ý: "y", ÿ: "y", ŷ: "y",
  ñ: "n", ń: "n", ņ: "n", ň: "n",
  ç: "c", ć: "c", ĉ: "c", ċ: "c", č: "c",
  ś: "s", ŝ: "s", ş: "s", ș: "s", š: "s",
  ź: "z", ż: "z", ž: "z",
  ď: "d", đ: "d", ğ: "g", ķ: "k", ḱ: "k", ḳ: "k", ḵ: "k",
  ĺ: "l", ḷ: "l", ŀ: "l", ł: "l",
  ŕ: "r", ŗ: "r", ř: "r", ť: "t", ţ: "t", ț: "t", ß: "ss", æ: "ae", œ: "oe",
};

export function stripDiacritics(input: string): string {
  if (!input) return "";
  let out = String(input)
    .replace(/[\u200b-\u200d\ufeff]/g, "")
    .normalize("NFC");
  if (typeof out.normalize === "function") {
    out = out.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  }
  out = out.replace(
    /[àáâãäåāăąèéêëēĕėęěìíîïīĭįòóôõöøōőùúûüūŭůűųýÿŷñńņňçćĉċčśŝşșšźżžďđğķḱḳḵĺḷŀłŕŗřťţțßæœ]/gi,
    (ch) => {
      const lower = ch.toLowerCase();
      const mapped = DIACRITIC_MAP[lower];
      if (!mapped) return ch;
      return ch !== lower ? mapped.toUpperCase() : mapped;
    }
  );
  return out.normalize("NFC");
}

export function normalizePlayerName(input: string): string {
  return stripDiacritics(String(input || ""))
    .replace(/\*/g, "")
    .replace(/\((?:c|vc|wk|c\/wk|captain|vice[- ]?captain)\)/gi, " ")
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}
