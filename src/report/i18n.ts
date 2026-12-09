import type { Language } from '../types/domain.js';

const labels = {
  en: {
    title: 'UI/UX QA Report',
    summary: 'Summary',
    findings: 'Findings',
    severity: 'Severity',
    category: 'Category',
    status: 'Status',
    expected: 'Expected',
    actual: 'Actual',
    standard: 'Standard',
    evidence: 'Evidence',
    phaseCoverage: 'Phase coverage',
    phase2NotRun: 'Phase 2 (actions, perfect pixel, performance, browser matrix) not run in v1',
    noFindings: 'No findings. All selected checks passed.'
  },
  vi: {
    title: 'Báo cáo QA UI/UX',
    summary: 'Tổng quan',
    findings: 'Danh sách lỗi',
    severity: 'Mức độ',
    category: 'Nhóm',
    status: 'Trạng thái',
    expected: 'Kỳ vọng',
    actual: 'Thực tế',
    standard: 'Chuẩn',
    evidence: 'Bằng chứng',
    phaseCoverage: 'Phạm vi phase',
    phase2NotRun: 'Phase 2 (actions, perfect pixel, performance, browser matrix) chưa chạy ở v1',
    noFindings: 'Không có lỗi. Các check đã chọn đều pass.'
  }
} as const;

export function t(lang: Language) {
  return labels[lang] ?? labels.en;
}