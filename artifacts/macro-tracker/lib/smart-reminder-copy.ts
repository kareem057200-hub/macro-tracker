export type SmartReminderKind = 'meal' | 'water' | 'protein';

export type SmartReminderMessage = {
  id: string;
  kind: SmartReminderKind;
  title: string;
  body: string;
};

export type SmartReminderPlanItem = {
  date: Date;
  message: SmartReminderMessage;
};

const MESSAGES: Record<SmartReminderKind, SmartReminderMessage[]> = {
  meal: [
    { id: 'meal-1', kind: 'meal', title: 'وقت وجبتك', body: 'إذا حان وقت وجبتك، سجّلها بهدوء عشان تتابع يومك.' },
    { id: 'meal-2', kind: 'meal', title: 'تذكير لطيف بالوجبة', body: 'خذ لحظة لوجبتك وسجّلها متى ما ناسبك.' },
    { id: 'meal-3', kind: 'meal', title: 'متابعة يومك', body: 'وجبتك القادمة فرصة بسيطة لمتابعة هدفك.' },
    { id: 'meal-4', kind: 'meal', title: 'كيف يومك؟', body: 'إذا أكلت، سجّل وجبتك عشان تبقى صورتك اليومية واضحة.' },
    { id: 'meal-5', kind: 'meal', title: 'تذكير الوجبات', body: 'سجّل وجبتك عندما يناسبك، خطوة بخطوة.' },
    { id: 'meal-6', kind: 'meal', title: 'خطوة هادئة', body: 'تسجيل الوجبة يساعدك تراجع يومك بدون ضغط.' },
  ],
  water: [
    { id: 'water-1', kind: 'water', title: 'وقت الماء', body: 'إذا احتجت، خذ استراحة قصيرة واشرب ماء حسب حاجتك.' },
    { id: 'water-2', kind: 'water', title: 'تذكير بالماء', body: 'تذكير بسيط بالماء؛ اشرب حسب احتياجك.' },
    { id: 'water-3', kind: 'water', title: 'استراحة قصيرة', body: 'خذ استراحة واشرب ماء إذا كان هذا مناسبًا لك.' },
    { id: 'water-4', kind: 'water', title: 'كيف شربك للماء؟', body: 'يمكنك تسجيل كوب ماء الآن إذا رغبت.' },
    { id: 'water-5', kind: 'water', title: 'تذكير لطيف', body: 'الماء متاح متى ما احتجت؛ سجّل الكمية إذا أحببت.' },
    { id: 'water-6', kind: 'water', title: 'استراحة ماء', body: 'لحظة بسيطة للماء، حسب حاجتك وجدولك.' },
  ],
  protein: [
    { id: 'protein-1', kind: 'protein', title: 'هدف البروتين', body: 'راجع ما تبقى من هدف البروتين واختر ما يناسبك.' },
    { id: 'protein-2', kind: 'protein', title: 'متابعة البروتين', body: 'إذا كان هدفك لم يكتمل، سجّل وجبتك القادمة لمتابعة البروتين.' },
    { id: 'protein-3', kind: 'protein', title: 'خطوة نحو هدفك', body: 'تحقق من هدف البروتين اليوم، بدون ضغط أو استعجال.' },
    { id: 'protein-4', kind: 'protein', title: 'تذكير البروتين', body: 'راجع تسجيلك اليومي؛ قد تكون قريبًا من هدف البروتين.' },
    { id: 'protein-5', kind: 'protein', title: 'كيف وصلت لهدفك؟', body: 'إذا رغبت، راجع البروتين المسجّل لبقية اليوم.' },
    { id: 'protein-6', kind: 'protein', title: 'متابعة هادئة', body: 'هدف البروتين مجرد متابعة؛ سجّل ما تناولته عندما يناسبك.' },
  ],
};

export type SmartReminderPolicy = {
  hour: number;
  minute?: number;
  sentToday: number;
  proteinGoalReached: boolean;
  dailyLimit?: number;
  quietStartHour?: number;
  quietEndHour?: number;
};

export function isSmartReminderQuietHour(
  hour: number,
  quietStartHour = 22,
  quietEndHour = 7,
): boolean {
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return true;
  if (quietStartHour === quietEndHour) return false;
  if (quietStartHour > quietEndHour) return hour >= quietStartHour || hour < quietEndHour;
  return hour >= quietStartHour && hour < quietEndHour;
}

export function canSendSmartReminder(
  kind: SmartReminderKind,
  policy: SmartReminderPolicy,
): boolean {
  const dailyLimit = policy.dailyLimit ?? 2;
  return Number.isInteger(policy.sentToday)
    && policy.sentToday >= 0
    && policy.sentToday < dailyLimit
    && !isSmartReminderQuietHour(policy.hour, policy.quietStartHour, policy.quietEndHour)
    && !(kind === 'protein' && policy.proteinGoalReached);
}

function pickMessage(
  kind: SmartReminderKind,
  previousId: string | undefined,
  usedIds: Set<string>,
  random: () => number,
): SmartReminderMessage | null {
  const candidates = MESSAGES[kind].filter((item) => item.id !== previousId && !usedIds.has(item.id));
  if (!candidates.length) return null;
  const sample = random();
  const index = Math.min(candidates.length - 1, Math.max(0, Math.floor(sample * candidates.length)));
  return candidates[index]!;
}

export function buildSmartReminderPlan({
  today,
  now = new Date(),
  proteinGoalReached,
  ramadanMode = false,
  lastMessageIds = {},
  random = Math.random,
  days = 7,
}: {
  today: string;
  now?: Date;
  proteinGoalReached: boolean;
  ramadanMode?: boolean;
  lastMessageIds?: Partial<Record<SmartReminderKind, string>>;
  random?: () => number;
  days?: number;
}): SmartReminderPlanItem[] {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(today);
  if (!match || !Number.isInteger(days) || days < 1 || days > 7) return [];
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const start = new Date(year, month, day);
  if (start.getFullYear() !== year || start.getMonth() !== month || start.getDate() !== day) return [];

  const plan: SmartReminderPlanItem[] = [];
  const usedIds = new Set<string>();
  const previousByKind = { ...lastMessageIds };
  for (let offset = 0; offset < days; offset += 1) {
    const date = new Date(year, month, day + offset);
    const slots = ramadanMode
      ? [{ hour: 20, minute: 0 }, { hour: 21, minute: 30 }]
      : [{ hour: 12, minute: 30 }, { hour: 18, minute: 30 }];
    for (const [slotIndex, slot] of slots.entries()) {
      const at = new Date(date.getFullYear(), date.getMonth(), date.getDate(), slot.hour, slot.minute);
      if (offset === 0 && at <= now) continue;
      if (isSmartReminderQuietHour(at.getHours())) continue;

      const preferredKinds: SmartReminderKind[] = offset === 0 && slotIndex === 1 && !proteinGoalReached
        ? ['protein']
        : slotIndex === 0 ? ['meal', 'water'] : ['water', 'meal'];
      const kind = preferredKinds[Math.floor(random() * preferredKinds.length)]!;
      if (!canSendSmartReminder(kind, {
        hour: at.getHours(),
        minute: at.getMinutes(),
        sentToday: offset === 0 ? plan.filter((item) => item.date.toDateString() === at.toDateString()).length : 0,
        proteinGoalReached: offset === 0 ? proteinGoalReached : false,
      })) continue;

      const message = pickMessage(kind, previousByKind[kind], usedIds, random);
      if (!message) continue;
      usedIds.add(message.id);
      previousByKind[kind] = message.id;
      plan.push({ date: at, message });
    }
  }
  return plan;
}
