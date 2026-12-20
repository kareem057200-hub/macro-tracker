import type { ProgressReportData } from './progress-report-data.ts';

export type ProgressReportLanguage = 'ar' | 'en';

const COPY = {
  ar: {
    title: 'تقرير التقدم',
    generated: 'تقرير خاص ببياناتك المحفوظة على هذا الجهاز أو الحساب.',
    summary: 'ملخص الفترة',
    loggedDays: 'أيام مسجلة',
    workouts: 'تمارين مكتملة',
    workoutCalories: 'حرق التمرين التقريبي',
    noWorkoutCalories: 'غير متاح دون وزن جسم صالح',
    average: 'متوسط الأيام المسجلة',
    food: 'التغذية اليومية',
    date: 'التاريخ',
    status: 'السجل',
    entries: 'أصناف',
    calories: 'السعرات',
    protein: 'بروتين',
    carbs: 'كارب',
    fat: 'دهون',
    noEntry: 'لا يوجد سجل',
    approximate: 'قيم تقريبية',
    weight: 'وزن الجسم',
    firstWeight: 'أول قراءة',
    lastWeight: 'آخر قراءة',
    change: 'التغير',
    noWeight: 'لا توجد قراءات وزن في هذه الفترة.',
    exercise: 'تغير أوزان التمارين',
    increased: 'زاد',
    decreased: 'قلّ',
    noExercise: 'لا توجد مقارنة بتمرين سابق في هذه الفترة.',
    measurements: 'قياسات الجسم',
    waist: 'الخصر',
    hips: 'الأرداف',
    chest: 'الصدر',
    arm: 'الذراع',
    noMeasurements: 'لا توجد قياسات جسم في هذه الفترة.',
    measurement: 'القياس',
    startMeasurement: 'بداية الفترة',
    endMeasurement: 'نهاية الفترة',
    averagesNote: 'المتوسط محسوب على الأيام المسجلة فقط؛ الأيام التي لا تحتوي على سجل ليست صفرًا.',
    estimateNote: 'القيم تقديرية للتتبع العام وليست بديلًا عن استشارة مختص. حرق التمرين لا يُضاف إلى هدف الأكل.',
  },
  en: {
    title: 'Progress report',
    generated: 'Based on data saved to this device or account.',
    summary: 'Period summary',
    loggedDays: 'Logged days',
    workouts: 'Completed workouts',
    workoutCalories: 'Estimated workout energy',
    noWorkoutCalories: 'Unavailable without a valid body weight',
    average: 'Average of logged days',
    food: 'Daily nutrition',
    date: 'Date',
    status: 'Log',
    entries: 'Items',
    calories: 'Calories',
    protein: 'Protein',
    carbs: 'Carbs',
    fat: 'Fat',
    noEntry: 'No entry',
    approximate: 'Approximate values',
    weight: 'Body weight',
    firstWeight: 'First reading',
    lastWeight: 'Last reading',
    change: 'Change',
    noWeight: 'No weight readings in this period.',
    exercise: 'Exercise weight changes',
    increased: 'Increased',
    decreased: 'Decreased',
    noExercise: 'No comparison with an earlier workout in this period.',
    measurements: 'Body measurements',
    waist: 'Waist',
    hips: 'Hips',
    chest: 'Chest',
    arm: 'Arm',
    noMeasurements: 'No body measurements in this period.',
    measurement: 'Measurement',
    startMeasurement: 'Start',
    endMeasurement: 'End',
    averagesNote: 'Averages use logged days only; days without a record are not treated as zero.',
    estimateNote: 'Values are estimates for general tracking and are not a substitute for professional advice. Workout energy is not added to the food target.',
  },
} as const;

function escapeHtml(value: string | number) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatDate(dateKey: string, language: ProgressReportLanguage) {
  const date = new Date(`${dateKey}T12:00:00`);
  return date.toLocaleDateString(language === 'ar' ? 'ar-SA' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatNumber(value: number, language: ProgressReportLanguage, digits = 1) {
  return value.toLocaleString(language === 'ar' ? 'ar-SA' : 'en-US', {
    maximumFractionDigits: digits,
  });
}

function cell(value: string | number) {
  return `<td>${escapeHtml(value)}</td>`;
}

export function buildProgressReportHtml(
  report: ProgressReportData,
  language: ProgressReportLanguage,
  arabicFontBase64?: string,
) {
  const copy = COPY[language];
  const dir = language === 'ar' ? 'rtl' : 'ltr';
  const fontFace = language === 'ar' && arabicFontBase64
    ? `@font-face{font-family:IBMPlexArabic;src:url(data:font/ttf;base64,${arabicFontBase64}) format('truetype');font-weight:400;}`
    : '';
  const nutritionRows = report.days.map((day) => `<tr>
    ${cell(formatDate(day.date, language))}
    ${cell(day.logged ? `${day.entries}` : copy.noEntry)}
    ${cell(day.logged ? formatNumber(day.calories, language) : '—')}
    ${cell(day.logged ? formatNumber(day.protein, language) : '—')}
    ${cell(day.logged ? formatNumber(day.carbs, language) : '—')}
    ${cell(day.logged ? formatNumber(day.fat, language) : '—')}
    ${cell(day.approximateEntries ? `${copy.approximate}: ${day.approximateEntries}` : '—')}
  </tr>`).join('');
  const averageRow = report.averages
    ? `<tr class="average"><th>${escapeHtml(copy.average)}</th><td></td><td>${escapeHtml(formatNumber(report.averages.calories, language))}</td><td>${escapeHtml(formatNumber(report.averages.protein, language))}</td><td>${escapeHtml(formatNumber(report.averages.carbs, language))}</td><td>${escapeHtml(formatNumber(report.averages.fat, language))}</td><td></td></tr>`
    : '';
  const exerciseRows = report.exerciseChanges.length
    ? report.exerciseChanges.map((item) => `<li>${escapeHtml(item.name)} — ${escapeHtml(item.direction === 'up' ? copy.increased : copy.decreased)} ${escapeHtml(formatNumber(item.kilograms, language))} ${language === 'ar' ? 'كغ' : 'kg'}</li>`).join('')
    : `<li>${escapeHtml(copy.noExercise)}</li>`;
  const weightRows = report.weight.first && report.weight.last
    ? `<div class="metric"><strong>${escapeHtml(copy.firstWeight)}</strong><span>${escapeHtml(formatDate(report.weight.first.date, language))} · ${escapeHtml(formatNumber(report.weight.first.kilograms, language))} kg</span></div>
       <div class="metric"><strong>${escapeHtml(copy.lastWeight)}</strong><span>${escapeHtml(formatDate(report.weight.last.date, language))} · ${escapeHtml(formatNumber(report.weight.last.kilograms, language))} kg</span></div>
       ${report.weight.change === null ? '' : `<div class="metric"><strong>${escapeHtml(copy.change)}</strong><span>${report.weight.change > 0 ? '+' : ''}${escapeHtml(formatNumber(report.weight.change, language))} kg</span></div>`}`
    : `<p>${escapeHtml(copy.noWeight)}</p>`;
  const measureKeys = [
    ['waist', copy.waist],
    ['hips', copy.hips],
    ['chest', copy.chest],
    ['arm', copy.arm],
  ] as const;
  const measurementRows = measureKeys.flatMap(([key, label]) => {
    const recorded = report.bodyMeasurements
      .map((entry) => ({ date: entry.date, value: entry.measurements[key] }))
      .filter((entry): entry is { date: string; value: number } => typeof entry.value === 'number' && Number.isFinite(entry.value))
      .sort((a, b) => a.date.localeCompare(b.date));
    if (!recorded.length) return [];
    const first = recorded[0];
    const last = recorded.at(-1)!;
    const change = first.date === last.date ? null : last.value - first.value;
    return [`<tr>${cell(label)}${cell(`${formatNumber(first.value, language)} cm`)}${cell(`${formatNumber(last.value, language)} cm`)}${cell(change === null ? '—' : `${change > 0 ? '+' : ''}${formatNumber(change, language)} cm`)}</tr>`];
  }).join('');
  const bodyRows = measurementRows
    ? `<table><thead><tr>${[copy.measurement, copy.startMeasurement, copy.endMeasurement, copy.change].map((label) => `<th>${escapeHtml(label)}</th>`).join('')}</tr></thead><tbody>${measurementRows}</tbody></table>`
    : `<p>${escapeHtml(copy.noMeasurements)}</p>`;

  return `<!doctype html>
  <html lang="${language}" dir="${dir}">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <style>
        ${fontFace}
        *{box-sizing:border-box}
        body{font-family:${language === 'ar' && arabicFontBase64 ? 'IBMPlexArabic,' : ''}Arial,sans-serif;color:#1d2a25;margin:0;padding:26px;line-height:1.55;direction:${dir}}
        header{border-bottom:3px solid #286b4c;padding-bottom:16px;margin-bottom:22px}
        h1{font-size:27px;margin:0 0 5px;color:#173c2a}
        h2{font-size:17px;margin:0 0 12px;color:#214b35}
        p{margin:5px 0;color:#5a665f;font-size:12px}
        section{margin:20px 0;page-break-inside:avoid}
        .range{font-weight:700;color:#2f493b}
        .summary{display:flex;gap:10px;flex-wrap:wrap}
        .summary div{flex:1;min-width:115px;background:#f0f5f1;border:1px solid #d7e4da;border-radius:10px;padding:12px}
        .summary strong{display:block;font-size:18px;color:#1e5b3c}
        .summary span{font-size:11px;color:#56645b}
        table{width:100%;border-collapse:collapse;font-size:10px}
        th,td{border:1px solid #dce4de;padding:7px 5px;text-align:${language === 'ar' ? 'right' : 'left'};vertical-align:top}
        th{background:#eef4ef;color:#244632}
        tr:nth-child(even){background:#fafcfb}
        .average{font-weight:700;background:#e8f1ea!important}
        .note{background:#f4f6f4;border-radius:8px;padding:9px 11px;margin-top:10px}
        .metric{display:flex;justify-content:space-between;gap:14px;border-bottom:1px solid #e2e8e3;padding:8px 2px;font-size:12px}
        ul{padding-inline-start:20px;margin:0}
        li{padding:5px 0;font-size:12px}
        .dot{margin:0 6px;color:#8a958e}
        footer{border-top:1px solid #dce4de;margin-top:24px;padding-top:10px;font-size:10px;color:#647168}
        @page{margin:14mm}
      </style>
    </head>
    <body>
      <header>
        <h1>${escapeHtml(copy.title)} · ${language === 'ar' ? 'ماكروز' : 'Macros'}</h1>
        <p class="range">${escapeHtml(formatDate(report.start, language))} — ${escapeHtml(formatDate(report.end, language))}</p>
        <p>${escapeHtml(copy.generated)}</p>
      </header>
      <section>
        <h2>${escapeHtml(copy.summary)}</h2>
        <div class="summary">
          <div><strong>${escapeHtml(formatNumber(report.loggedDays, language, 0))}</strong><span>${escapeHtml(copy.loggedDays)}</span></div>
          <div><strong>${escapeHtml(formatNumber(report.completedWorkouts, language, 0))}</strong><span>${escapeHtml(copy.workouts)}</span></div>
          <div><strong>${report.estimatedWorkoutCalories === null || report.estimatedWorkoutCalories === undefined ? '—' : `~${escapeHtml(formatNumber(report.estimatedWorkoutCalories, language, 0))}`}</strong><span>${escapeHtml(copy.workoutCalories)}</span></div>
        </div>
        ${report.estimatedWorkoutCalories === null || report.estimatedWorkoutCalories === undefined ? `<p>${escapeHtml(copy.noWorkoutCalories)}</p>` : ''}
      </section>
      <section>
        <h2>${escapeHtml(copy.food)}</h2>
        <table>
          <thead><tr>${[copy.date, copy.entries, `${copy.calories} kcal`, `${copy.protein} g`, `${copy.carbs} g`, `${copy.fat} g`, copy.approximate].map((label) => `<th>${escapeHtml(label)}</th>`).join('')}</tr></thead>
          <tbody>${nutritionRows}${averageRow}</tbody>
        </table>
        <p class="note">${escapeHtml(copy.averagesNote)}</p>
      </section>
      <section>
        <h2>${escapeHtml(copy.exercise)}</h2>
        <ul>${exerciseRows}</ul>
      </section>
      <section>
        <h2>${escapeHtml(copy.weight)}</h2>
        ${weightRows}
      </section>
      <section>
        <h2>${escapeHtml(copy.measurements)}</h2>
        ${bodyRows}
      </section>
      <footer>${escapeHtml(copy.estimateNote)}</footer>
    </body>
  </html>`;
}
