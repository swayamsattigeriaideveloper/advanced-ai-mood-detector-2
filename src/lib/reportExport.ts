import type { MoodEntry } from './types';

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadBlob(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportMoodReportCsv(entries: MoodEntry[], scopeLabel: string): void {
  const headers = [
    'Date',
    'Author',
    'Modality',
    'Selected Language',
    'Detected Language',
    'Primary Mood',
    'Category',
    'Valence (-100 to 100)',
    'Arousal (0 to 100)',
    'Confidence (%)',
    'Joy',
    'Calm',
    'Curiosity',
    'Surprise',
    'Sadness',
    'Anger',
    'Anxiety',
    'Fatigue',
    'Review Status',
    'Needs Follow-Up',
    'Shared With Staff',
    'Summary',
    'Excerpt',
    'Recommendation',
    'Staff Note',
  ];

  const rows = entries.map((e) => [
    e.createdAt.toISOString(),
    e.authorName,
    e.modality,
    e.language,
    e.detectedLanguage,
    e.primaryMood,
    e.moodCategory,
    e.valence,
    e.arousal,
    e.confidence,
    e.emotionScores.joy,
    e.emotionScores.calm,
    e.emotionScores.curiosity,
    e.emotionScores.surprise,
    e.emotionScores.sadness,
    e.emotionScores.anger,
    e.emotionScores.anxiety,
    e.emotionScores.fatigue,
    e.reviewStatus,
    e.needsFollowUp ? 'Yes' : 'No',
    e.shareWithStaff ? 'Yes' : 'No',
    e.summary,
    e.excerpt,
    e.recommendation,
    e.staffNote,
  ]);

  const csv = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.map(escapeCsvCell).join(','))].join('\n');
  const stamp = new Date().toISOString().slice(0, 10);
  downloadBlob(csv, `mood-report-${scopeLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${stamp}.csv`, 'text/csv;charset=utf-8');
}

export function exportMoodReportJson(entries: MoodEntry[], scopeLabel: string): void {
  const avgValence = entries.length
    ? Math.round(entries.reduce((sum, e) => sum + e.valence, 0) / entries.length)
    : 0;
  const payload = {
    reportTitle: 'Advanced AI Mood Tracker Report',
    scope: scopeLabel,
    generatedAt: new Date().toISOString(),
    totalEntries: entries.length,
    averageValence: avgValence,
    entries: entries.map((e) => ({
      ...e,
      createdAt: e.createdAt.toISOString(),
      updatedAt: e.updatedAt.toISOString(),
    })),
  };
  const stamp = new Date().toISOString().slice(0, 10);
  downloadBlob(
    JSON.stringify(payload, null, 2),
    `mood-report-${scopeLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${stamp}.json`,
    'application/json;charset=utf-8'
  );
}
