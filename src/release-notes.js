export const DEFAULT_STORE_LIMIT = 4000;

export const SUPPORTED_LANGUAGES = {
  en: {
    name: "English",
    labels: { features: "New", fixes: "Fixed", improvements: "Improved" },
    intro: "This update includes:",
    features: "Added",
    fixes: "Fixed",
    improvements: "Improved",
  },
  de: {
    name: "Deutsch",
    labels: { features: "Neu", fixes: "Behoben", improvements: "Verbessert" },
    intro: "Dieses Update enthält:",
    features: "Neu",
    fixes: "Behoben",
    improvements: "Verbessert",
  },
  es: {
    name: "Español",
    labels: { features: "Novedades", fixes: "Correcciones", improvements: "Mejoras" },
    intro: "Esta actualización incluye:",
    features: "Añadido",
    fixes: "Corregido",
    improvements: "Mejorado",
  },
  fr: {
    name: "Français",
    labels: { features: "Nouveautés", fixes: "Corrections", improvements: "Améliorations" },
    intro: "Cette mise à jour comprend :",
    features: "Ajouté",
    fixes: "Corrigé",
    improvements: "Amélioré",
  },
  it: {
    name: "Italiano",
    labels: { features: "Novità", fixes: "Correzioni", improvements: "Migliorie" },
    intro: "Questo aggiornamento include:",
    features: "Aggiunto",
    fixes: "Corretto",
    improvements: "Migliorato",
  },
  ja: {
    name: "日本語",
    labels: { features: "新機能", fixes: "修正", improvements: "改善" },
    intro: "このアップデートの内容:",
    features: "追加",
    fixes: "修正",
    improvements: "改善",
  },
  ko: {
    name: "한국어",
    labels: { features: "새 기능", fixes: "수정", improvements: "개선" },
    intro: "이번 업데이트 내용:",
    features: "추가",
    fixes: "수정",
    improvements: "개선",
  },
  pt: {
    name: "Português",
    labels: { features: "Novidades", fixes: "Correções", improvements: "Melhorias" },
    intro: "Esta atualização inclui:",
    features: "Adicionado",
    fixes: "Corrigido",
    improvements: "Melhorado",
  },
  "zh-Hans": {
    name: "简体中文",
    labels: { features: "新功能", fixes: "修复", improvements: "改进" },
    intro: "本次更新包括：",
    features: "新增",
    fixes: "修复",
    improvements: "改进",
  },
};

const NOISE_PATTERNS = [
  /^(merge (pull request|branch)|merge remote-tracking)/i,
  /^(revert\s+":?)/i,
  /^(chore|ci|test|tests|docs|build)(\(.+?\))?!?:/i,
  /^(wip|bump version|release v?\d)/i,
  /^(update|bump) (dependencies|dependency|lockfile)$/i,
];

const FIX_PATTERN = /^(fix|bugfix|hotfix)(\(.+?\))?!?:\s*/i;
const FEATURE_PATTERN = /^(feat|feature|add)(\(.+?\))?!?:\s*/i;

function cleanSubject(subject) {
  let cleaned = subject.trim();
  if (["-", "*", "•"].includes(cleaned[0])) cleaned = cleaned.slice(1).trimStart();

  if (cleaned.startsWith("[")) {
    const end = cleaned.indexOf("]");
    if (end !== -1) cleaned = cleaned.slice(end + 1).trimStart();
  }

  if (cleaned.endsWith(")")) {
    const start = cleaned.lastIndexOf("(");
    if (
      start !== -1 &&
      cleaned
        .slice(start + 1, -1)
        .split(",")
        .every((reference) => /^#\d+$/.test(reference.trim()))
    ) {
      cleaned = cleaned.slice(0, start).trimEnd();
    }
  }

  const finalSpace = cleaned.lastIndexOf(" ");
  if (finalSpace !== -1 && /^#\d+$/.test(cleaned.slice(finalSpace + 1))) {
    cleaned = cleaned.slice(0, finalSpace).trimEnd();
  }

  return cleaned.split(/\s+/).join(" ");
}

function sentence(value) {
  if (!value) return "";
  return value[0].toUpperCase() + value.slice(1);
}

export function parseCommits(input) {
  return String(input)
    .split(/\n|\r\n?/)
    .map(cleanSubject)
    .filter(Boolean)
    .filter((subject) => !NOISE_PATTERNS.some((pattern) => pattern.test(subject)))
    .map((subject) => {
      let category = "improvements";
      let description = subject;

      if (FIX_PATTERN.test(subject)) {
        category = "fixes";
        description = subject.replace(FIX_PATTERN, "");
      } else if (FEATURE_PATTERN.test(subject)) {
        category = "features";
        description = subject.replace(FEATURE_PATTERN, "");
      } else {
        description = subject.replace(
          /^(perf|performance|refactor|improve|improvement)(\(.+?\))?!?:\s*/i,
          "",
        );
      }

      return { category, subject: sentence(description) };
    })
    .filter((commit) => commit.subject)
    .filter(
      (commit, index, all) =>
        all.findIndex((other) => other.subject.toLowerCase() === commit.subject.toLowerCase()) === index,
    );
}

function localizeEntry(commit, language) {
  const text = SUPPORTED_LANGUAGES[language];
  return `${text[commit.category]} ${commit.subject[0].toLowerCase()}${commit.subject.slice(1)}`;
}

function groupedText(commits, language) {
  const locale = SUPPORTED_LANGUAGES[language];
  const sections = [];

  for (const category of ["features", "fixes", "improvements"]) {
    const items = commits.filter((commit) => commit.category === category);
    if (items.length) {
      sections.push(
        `### ${locale.labels[category]}\n${items.map((item) => `- ${item.subject}`).join("\n")}`,
      );
    }
  }

  return sections.join("\n\n");
}

export function truncate(text, limit = DEFAULT_STORE_LIMIT) {
  if (!Number.isInteger(limit) || limit < 1) {
    throw new TypeError("Character limit must be a positive integer.");
  }

  const characters = Array.from(text);
  if (characters.length <= limit) return text;
  if (limit === 1) return "…";

  const candidate = characters.slice(0, limit - 1).join("").replace(/\s+\S*$/, "").trimEnd();
  return `${candidate || characters.slice(0, limit - 1).join("")}…`;
}

function whatsNewText(commits, language, limit) {
  const locale = SUPPORTED_LANGUAGES[language];
  const items = commits.map((commit) => `• ${localizeEntry(commit, language)}`);
  const full = [locale.intro, ...items].join("\n");
  return truncate(full, limit);
}

export function generateReleaseNotes(input, options = {}) {
  const commits = typeof input === "string" ? parseCommits(input) : input;
  if (!Array.isArray(commits) || commits.length === 0) {
    throw new Error("No user-facing commits were found.");
  }

  const languages = (options.languages ?? ["en"]).map((language) => language.trim());
  const unknown = languages.find((language) => !SUPPORTED_LANGUAGES[language]);
  if (unknown) {
    throw new Error(
      `Unsupported language "${unknown}". Supported languages: ${Object.keys(SUPPORTED_LANGUAGES).join(", ")}.`,
    );
  }
  const limit = options.storeLimit ?? DEFAULT_STORE_LIMIT;

  return Object.fromEntries(
    languages.map((language) => [
      language,
      {
        name: SUPPORTED_LANGUAGES[language].name,
        releaseNotes: groupedText(commits, language),
        whatsNew: whatsNewText(commits, language, limit),
        characterCount: Array.from(whatsNewText(commits, language, limit)).length,
      },
    ]),
  );
}
