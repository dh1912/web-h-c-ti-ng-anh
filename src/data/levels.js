// Màu sắc và mô tả cấp độ CEFR dùng thống nhất trong toàn bộ ứng dụng.
export const levels = [
  { id: 'A1', name: 'Mới bắt đầu', color: '#66a88f', units: 12 },
  { id: 'A2', name: 'Sơ cấp', color: '#e8a75a', units: 14 },
  { id: 'B1', name: 'Trung cấp', color: '#7886d9', units: 16 },
  { id: 'B2', name: 'Trung cao cấp', color: '#d87986', units: 16 },
  { id: 'C1', name: 'Nâng cao', color: '#56a9bb', units: 14 },
  { id: 'C2', name: 'Thành thạo', color: '#ac83ca', units: 12 },
];

export const featuredLesson = {
  level: 'A2',
  unit: 'Unit 03',
  title: 'A day in my life',
  subtitle: 'Kể về một ngày thường nhật của bạn',
  duration: '15 phút',
  vocabulary: 12,
  skills: ['Từ vựng', 'Ngữ pháp', 'Nghe'],
};

export const weeklyActivity = [
  { day: 'T2', value: 38 }, { day: 'T3', value: 62 }, { day: 'T4', value: 48 },
  { day: 'T5', value: 82 }, { day: 'T6', value: 56 }, { day: 'T7', value: 96 }, { day: 'CN', value: 35 },
];