import course from './course.json';
import itCourse from './it-course.json';

export const CEFR_COURSE = course.levels;
export const IT_COURSE_LEVELS = itCourse.levels;
export const LEVEL_ORDER = CEFR_COURSE.map((item) => item.id);

export const ALL_COURSES = [
  ...CEFR_COURSE.map((level) => ({ ...level, branch: 'General English' })),
  ...IT_COURSE_LEVELS.map((level) => ({ ...level, branch: 'IT English' })),
];

function buildAllVocabulary() {
  const seen = new Set();
  const list = [];

  for (const level of ALL_COURSES) {
    for (const unit of level.units) {
      for (const [word, ipa, meaning, example] of unit.vocabulary) {
        const normalized = word.trim().toLowerCase();
        if (seen.has(normalized)) continue;
        seen.add(normalized);
        list.push({
          word,
          ipa,
          meaning,
          example,
          unit: unit.title,
          unitId: unit.id,
          level: level.id,
          branch: level.branch,
        });
      }
    }
  }

  return list;
}

export const ALL_VOCABULARY = buildAllVocabulary();

export function searchUnits(query) {
  const normalized = String(query || '').toLowerCase().trim();
  if (!normalized) return [];

  return ALL_COURSES.flatMap((level) =>
    level.units
      .filter((unit) => {
        const haystack = [
          unit.id,
          unit.title,
          unit.theme,
          unit.grammar?.title || '',
          level.id,
          level.name,
          level.branch,
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(normalized);
      })
      .map((unit) => ({ level, unit, branch: level.branch })),
  );
}
