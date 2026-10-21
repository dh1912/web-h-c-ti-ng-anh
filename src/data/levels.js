import course from './course.json';

// Keep displayed unit totals in sync with the actual course data.
export const levels = [
  ...course.levels.map(({ id, name, color, units }) => ({ id, name, color, units: units.length })),
];