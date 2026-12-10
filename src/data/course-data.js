import course from './course.json';
export const CEFR_COURSE = course.levels;
export const LEVEL_ORDER = CEFR_COURSE.map(item => item.id);
