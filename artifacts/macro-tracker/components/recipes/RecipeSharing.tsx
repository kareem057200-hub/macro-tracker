'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import { useAuth } from '@clerk/expo';
import {
  deleteRecipeCollection,
  getOwnRecipeCollection,
  getRecipeCollection,
  publishRecipeCollection,
  type RecipeCollection,
} from '@workspace/api-client-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { ActionButton, Card, Field } from '@/components/MacroUI';
import { useMacro } from '@/context/MacroContext';
import { useColors } from '@/hooks/useColors';
import type { FoodProduct } from '@/lib/foods';
import { calculateRecipe, isRecipeFood, makeRecipeFood, type RecipeFood } from '@/lib/recipes';
import { Chip, r1, styles as shared } from './shared';

const CODE_RE = /^[A-Z0-9-]{2,20}$/;
const normCode = (t: string) => t.trim().toUpperCase();

function readStatus(error: unknown): number | undefined {
  if (error && typeof error === 'object' && 'status' in error) {
    const s = (error as { status?: unknown }).status;
    return typeof s === 'number' ? s : undefined;
  }
  return undefined;
}
function readMessage(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'data' in error) {
    const d = (error as { data?: { error?: unknown } }).data;
    if (d && typeof d.error === 'string' && d.error) return d.error;
  }
  return fallback;
}

/** Only accept remote entries that pass the same validation as local recipes. */
function validRemote(list: unknown): RecipeFood[] {
  if (!Array.isArray(list)) return [];
  const out: RecipeFood[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const f = item as FoodProduct;
    if (typeof f.id !== 'string' || !f.id || typeof f.name !== 'string' || !f.name.trim()) continue;
    if (isRecipeFood(f)) out.push(f);
  }
  return out;
}

type Lookup =
  | { state: 'idle' }
  | { state: 'loading'; code: string }
  | { state: 'notfound'; code: string }
  | { state: 'error'; code: string; message: string }
  | { state: 'ready'; code: string; title: string; updatedAt: string; recipes: RecipeFood[]; skipped: number };

export function RecipeSharing({ recipes }: { recipes: RecipeFood[] }) {
  useUiLanguage();
  const colors = useColors();
  const { isSignedIn, userId } = useAuth();
  const { customFoods, saveRecipe } = useMacro();
  const [open, setOpen] = useState<'none' | 'find' | 'publish'>('none');

  // ---- lookup (public, guest allowed)
  const [lookupText, setLookupText] = useState('');
  const [lookup, setLookup] = useState<Lookup>({ state: 'idle' });
  const [expanded, setExpanded] = useState<string | null>(null);
  const [importMsg, setImportMsg] = useState('');
  const lookupReq = useRef(0);
  const importingRef = useRef(false);

  // ---- own collection (private, signed-in only)
  const [own, setOwn] = useState<RecipeCollection | null>(null);
  const [ownLoading, setOwnLoading] = useState(false);
  const [ownError, setOwnError] = useState('');
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState<'none' | 'publish' | 'delete'>('none');
  const [publishMsg, setPublishMsg] = useState('');
  const [publishErr, setPublishErr] = useState('');
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const ownReq = useRef(0);

  const resetPrivate = () => {
    ownReq.current += 1;
    setOwn(null); setOwnLoading(false); setOwnError(''); setCode(''); setTitle('');
    setConsent(false); setBusy('none'); setPublishMsg(''); setPublishErr(''); setConfirmRevoke(false);
  };

  // Auth change: drop every private request and value; also stale import feedback.
  useEffect(() => {
    resetPrivate();
    lookupReq.current += 1;
    setLookup({ state: 'idle' });
    setImportMsg('');
    importingRef.current = false;
    return () => { ownReq.current += 1; lookupReq.current += 1; };
  }, [userId]);

  const loadOwn = async () => {
    if (!isSignedIn) return;
    const id = ++ownReq.current;
    setOwnLoading(true); setOwnError('');
    try {
      const res = await getOwnRecipeCollection();
      if (id !== ownReq.current) return;
      setOwn(res ?? null);
      if (res) { setCode(res.code); setTitle(res.title); }
    } catch (e) {
      if (id !== ownReq.current) return;
      setOwnError(readMessage(e, tx('تعذر تحميل مجموعتك المنشورة.')));
    } finally {
      if (id === ownReq.current) setOwnLoading(false);
    }
  };

  useEffect(() => {
    if (open === 'publish' && isSignedIn) void loadOwn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, isSignedIn, userId]);

  const runLookup = async () => {
    const c = normCode(lookupText);
    setImportMsg('');
    setExpanded(null);
    if (!CODE_RE.test(c)) {
      setLookup({ state: 'error', code: c, message: tx('الرمز من 2 إلى 20 حرفًا: أحرف إنجليزية كبيرة وأرقام وشرطة.') });
      return;
    }
    const id = ++lookupReq.current;
    setLookup({ state: 'loading', code: c });
    try {
      const res = await getRecipeCollection(c);
      if (id !== lookupReq.current) return;
      const valid = validRemote(res?.recipes);
      const total = Array.isArray(res?.recipes) ? res.recipes.length : 0;
      setLookup({ state: 'ready', code: res.code || c, title: res.title, updatedAt: res.updatedAt, recipes: valid, skipped: total - valid.length });
    } catch (e) {
      if (id !== lookupReq.current) return;
      if (readStatus(e) === 404) setLookup({ state: 'notfound', code: c });
      else setLookup({ state: 'error', code: c, message: readMessage(e, tx('تعذر الوصول للخادم. تحقق من الاتصال وحاول مرة أخرى.')) });
    }
  };

  const existingIds = useMemo(() => new Set(customFoods.map((f) => f.id)), [customFoods]);

  const importAll = () => {
    if (lookup.state !== 'ready' || importingRef.current) return;
    importingRef.current = true;
    let added = 0; let kept = 0; let failed = 0;
    for (const remote of lookup.recipes) {
      const id = `shared-${lookup.code}-${remote.id}`;
      if (existingIds.has(id)) { kept += 1; continue; }
      try {
        saveRecipe(makeRecipeFood(id, remote.name, remote.recipe));
        added += 1;
      } catch { failed += 1; }
    }
    importingRef.current = false;
    setImportMsg([
      added ? tx('أُضيفت {0} وصفة إلى وصفاتي.', added) : tx('لم تُضف وصفات جديدة.'),
      kept ? tx('{0} موجودة مسبقًا ولم تُستبدل.', kept) : '',
      failed ? tx('{0} تعذر حفظها.', failed) : '',
    ].filter(Boolean).join(' '));
  };

  const publish = async () => {
    if (!isSignedIn || busy !== 'none') return;
    const c = normCode(code);
    const t = title.trim();
    setPublishErr(''); setPublishMsg('');
    if (!CODE_RE.test(c)) return setPublishErr(tx('الرمز من 2 إلى 20: أحرف إنجليزية كبيرة وأرقام وشرطة، مثل K1.'));
    if (!t || t.length > 80) return setPublishErr(tx('اكتب عنوانًا حتى 80 حرفًا.'));
    if (recipes.length === 0) return setPublishErr(tx('لا توجد وصفات لنشرها.'));
    if (!consent) return setPublishErr(tx('أكّد الموافقة على النشر العام أولًا.'));
    const id = ++ownReq.current;
    setBusy('publish');
    try {
      const res = await publishRecipeCollection({ code: c, title: t, publicConsent: true, recipes: recipes.map((r) => ({ ...r }) as Record<string, unknown>) });
      if (id !== ownReq.current) return;
      setOwn(res); setCode(res.code); setTitle(res.title); setConsent(false);
      setPublishMsg(tx('نُشرت {0} وصفة برمز {1}. أي تعديل لاحق يحتاج إعادة نشر.', recipes.length, res.code));
    } catch (e) {
      if (id !== ownReq.current) return;
      setPublishErr(readStatus(e) === 409
        ? tx('الرمز {0} مستخدم من حساب آخر. اختر رمزًا مختلفًا.', c)
        : readMessage(e, tx('تعذر النشر الآن. حاول مرة أخرى.')));
    } finally {
      if (id === ownReq.current) setBusy('none');
    }
  };

  const revoke = async () => {
    if (!isSignedIn || busy !== 'none') return;
    const id = ++ownReq.current;
    const revokedCode = own?.code;
    setBusy('delete'); setPublishErr(''); setPublishMsg('');
    try {
      await deleteRecipeCollection();
      if (id !== ownReq.current) return;
      setOwn(null); setConfirmRevoke(false); setConsent(false);
      setPublishMsg(tx('أُلغي النشر. لم يعد الرمز يعرض وصفاتك.'));
      if (revokedCode && lookup.state !== 'idle' && 'code' in lookup && lookup.code === revokedCode) {
        lookupReq.current += 1; setLookup({ state: 'idle' }); setImportMsg('');
      }
    } catch (e) {
      if (id !== ownReq.current) return;
      setPublishErr(readMessage(e, tx('تعذر إلغاء النشر. حاول مرة أخرى.')));
    } finally {
      if (id === ownReq.current) setBusy('none');
    }
  };

  return (
    <Card style={logicalStyle(s.card)}>
      <View style={logicalStyle(s.head)}>
        <View style={logicalStyle([s.icon, { backgroundColor: colors.accent }])}>
          <Feather name="share-2" size={17} color={colors.accentForeground} />
        </View>
        <View style={logicalStyle({ flex: 1, alignItems: 'flex-end' })}>
          <Text style={logicalStyle([shared.label, { color: colors.foreground }])}>{tx('مجموعات الوصفات بالرمز')}</Text>
          <Text style={logicalStyle([shared.meta, { color: colors.mutedForeground }])}>{tx('ابحث برمز مثل K1 وانسخ الوصفات، أو انشر وصفاتك برمزك.')}</Text>
        </View>
      </View>
      <View style={logicalStyle(shared.chips)}>
        <Chip label={tx('ابحث برمز')} active={open === 'find'} onPress={() => setOpen(open === 'find' ? 'none' : 'find')} testID="sharing-tab-find" />
        <Chip label={tx('انشر وصفاتي')} active={open === 'publish'} onPress={() => setOpen(open === 'publish' ? 'none' : 'publish')} testID="sharing-tab-publish" />
      </View>

      {open === 'find' ? (
        <View style={logicalStyle(s.section)}>
          <View style={logicalStyle(shared.row)}>
            <View style={logicalStyle([shared.searchBox, { backgroundColor: colors.background, borderColor: colors.input }])}>
              <Feather name="hash" size={16} color={colors.mutedForeground} />
              <TextInput
                value={lookupText}
                onChangeText={(t) => {
                  setLookupText(t.toUpperCase());
                  lookupReq.current += 1;
                  if (lookup.state !== 'idle') setLookup({ state: 'idle' });
                  setImportMsg('');
                }}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={20}
                placeholder="K1"
                placeholderTextColor={colors.mutedForeground}
                returnKeyType="search"
                onSubmitEditing={() => void runLookup()}
                testID="collection-code-input"
                style={logicalStyle([shared.searchInput, { color: colors.foreground }])}
              />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tx('ابحث عن المجموعة')}
              disabled={!lookupText.trim() || lookup.state === 'loading'}
              onPress={() => void runLookup()}
              testID="collection-lookup"
              style={logicalStyle([shared.roundBtn, { backgroundColor: colors.primary, opacity: lookupText.trim() ? 1 : 0.5 }])}
            >
              {lookup.state === 'loading' ? <ActivityIndicator color={colors.primaryForeground} /> : <Feather name="arrow-left" size={19} color={colors.primaryForeground} />}
            </Pressable>
          </View>
          <Text style={logicalStyle([shared.meta, { color: colors.mutedForeground }])}>{tx('الرموز عامة وليست كلمات مرور؛ أي شخص يعرف الرمز يرى المجموعة.')}</Text>

          {lookup.state === 'loading' ? [0, 1].map((i) => <View key={i} style={logicalStyle([shared.skeleton, { backgroundColor: colors.muted }])} />) : null}
          {lookup.state === 'notfound' ? (
            <Text style={logicalStyle([shared.body, { color: colors.mutedForeground }])} testID="collection-notfound">{tx('لا توجد مجموعة منشورة بالرمز ')}{lookup.code}.</Text>
          ) : null}
          {lookup.state === 'error' ? (
            <View style={logicalStyle({ gap: 8 })}>
              <Text style={logicalStyle([shared.err, { color: colors.destructive }])}>{lookup.message}</Text>
              {CODE_RE.test(lookup.code) ? <ActionButton title={tx('إعادة المحاولة')} secondary onPress={() => void runLookup()} testID="collection-retry" /> : null}
            </View>
          ) : null}
          {lookup.state === 'ready' ? (
            <View style={logicalStyle({ gap: 10 })} testID="collection-result">
              <View style={logicalStyle({ alignItems: 'flex-end', gap: 2 })}>
                <Text style={logicalStyle([s.title, { color: colors.foreground }])}>{lookup.title}</Text>
                <Text style={logicalStyle([shared.meta, { color: colors.mutedForeground }])}>
                  {lookup.code} · {lookup.recipes.length} {tx(' وصفة')}{lookup.updatedAt ? tx(' · آخر نشر {0}', new Date(lookup.updatedAt).toLocaleDateString('ar')) : ''}
                </Text>
                {lookup.skipped > 0 ? <Text style={logicalStyle([shared.meta, { color: colors.destructive }])}>{tx('تجاهلنا ')}{lookup.skipped} {tx(' عنصرًا غير صالح.')}</Text> : null}
              </View>
              {lookup.recipes.length === 0 ? (
                <Text style={logicalStyle([shared.body, { color: colors.mutedForeground }])}>{tx('المجموعة لا تحتوي وصفات صالحة.')}</Text>
              ) : lookup.recipes.map((r) => (
                <RemoteRecipe
                  key={r.id}
                  recipe={r}
                  open={expanded === r.id}
                  imported={existingIds.has(`shared-${lookup.code}-${r.id}`)}
                  onToggle={() => setExpanded(expanded === r.id ? null : r.id)}
                />
              ))}
              {lookup.recipes.length > 0 ? (
                <ActionButton
                  title={tx('انسخ كل الوصفات إلى وصفاتي')}
                  onPress={importAll}
                  icon={<Feather name="download" size={16} color={colors.primaryForeground} />}
                  testID="collection-import-all"
                />
              ) : null}
              <Text style={logicalStyle([shared.meta, { color: colors.mutedForeground }])}>{tx('النسخ يضيفها إلى وصفاتي فقط، ولا يسجلها في يومك. المنسوخ سابقًا لا يُستبدل.')}</Text>
              {importMsg ? <Text style={logicalStyle([shared.body, { color: colors.primary }])} testID="collection-import-msg">{importMsg}</Text> : null}
            </View>
          ) : null}
        </View>
      ) : null}

      {open === 'publish' ? (
        <View style={logicalStyle(s.section)}>
          {!isSignedIn ? (
            <Text style={logicalStyle([shared.body, { color: colors.mutedForeground }])}>{tx('سجّل الدخول لنشر وصفاتك برمز. البحث والنسخ متاحان بدون حساب.')}</Text>
          ) : ownLoading ? (
            <View style={logicalStyle([shared.skeleton, { backgroundColor: colors.muted }])} />
          ) : (
            <>
              {ownError ? (
                <View style={logicalStyle({ gap: 8 })}>
                  <Text style={logicalStyle([shared.err, { color: colors.destructive }])}>{ownError}</Text>
                  <ActionButton title={tx('إعادة المحاولة')} secondary onPress={() => void loadOwn()} testID="own-collection-retry" />
                </View>
              ) : null}
              {own ? (
                <ActionButton
                  title={tx('شارك رابط حسابي')}
                  testID="share-account-link"
                  onPress={() => {
                    const domain = process.env.EXPO_PUBLIC_DOMAIN?.replace(/^https?:\/\//, '').replace(/\/+$/, '');
                    if (!domain) return;
                    void Share.share({ message: `https://${domain}/api/u/${encodeURIComponent(own.code)}` }).catch(() => undefined);
                  }}
                />
              ) : null}
              {own ? (
                <View style={logicalStyle([s.status, { backgroundColor: colors.muted }])}>
                  <Text style={logicalStyle([shared.body, { color: colors.foreground }])}>{tx('منشورة الآن برمز ')}{own.code}: {own.title}</Text>
                  <Text style={logicalStyle([shared.meta, { color: colors.mutedForeground }])}>
                    {own.recipes.length} {tx(' وصفة · نسخة ثابتة من ')}{new Date(own.updatedAt).toLocaleString('ar')}{tx('. تعديلاتك بعدها لا تظهر حتى تعيد النشر.')}</Text>
                </View>
              ) : null}
              <Field label={tx('الرمز العام')} value={code} onChangeText={(t) => setCode(t.toUpperCase())} autoCapitalize="characters" autoCorrect={false} maxLength={20} placeholder="K1" testID="publish-code" />
              <Field label={tx('عنوان المجموعة')} value={title} onChangeText={setTitle} maxLength={80} placeholder={tx('مثال: أكلات البيت الخفيفة')} testID="publish-title" />
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: consent }}
                onPress={() => setConsent((v) => !v)}
                style={logicalStyle(s.consent)}
                testID="publish-consent"
              >
                <View style={logicalStyle([s.box, { borderColor: consent ? colors.primary : colors.border, backgroundColor: consent ? colors.primary : colors.card }])}>
                  {consent ? <Feather name="check" size={13} color={colors.primaryForeground} /> : null}
                </View>
                <Text style={logicalStyle([shared.meta, { flex: 1, color: colors.mutedForeground }])}>
                  {tx('أفهم أن نسخة كاملة من كل وصفاتي الحالية (')}{recipes.length}{tx(') بأسمائها وملاحظاتها ومكوناتها وقيمها الغذائية ستصبح عامة لأي شخص يعرف الرمز. بيانات حسابي لا تُنشر.')}</Text>
              </Pressable>
              <ActionButton
                title={own ? tx('أعد النشر بالوصفات الحالية') : tx('انشر المجموعة')}
                onPress={() => void publish()}
                loading={busy === 'publish'}
                disabled={busy !== 'none' || !consent || recipes.length === 0}
                testID="publish-collection"
              />
              {own ? (
                confirmRevoke ? (
                  <View style={logicalStyle({ gap: 8 })}>
                    <Text style={logicalStyle([shared.body, { color: colors.destructive }])}>{tx('إلغاء نشر ')}{own.code}{tx('؟ لن يعود أحد قادرًا على رؤيتها. وصفاتك المحلية لا تتأثر.')}</Text>
                    <View style={logicalStyle(shared.row)}>
                      <View style={logicalStyle({ flex: 1 })}><ActionButton title={tx('ألغِ النشر')} onPress={() => void revoke()} loading={busy === 'delete'} disabled={busy !== 'none'} testID="confirm-revoke-collection" /></View>
                      <View style={logicalStyle({ flex: 1 })}><ActionButton title={tx('تراجع')} secondary onPress={() => setConfirmRevoke(false)} testID="cancel-revoke-collection" /></View>
                    </View>
                  </View>
                ) : (
                  <ActionButton title={tx('إلغاء النشر')} secondary onPress={() => setConfirmRevoke(true)} disabled={busy !== 'none'} testID="revoke-collection" />
                )
              ) : null}
              {publishErr ? <Text style={logicalStyle([shared.err, { color: colors.destructive }])} testID="publish-error">{publishErr}</Text> : null}
              {publishMsg ? <Text style={logicalStyle([shared.body, { color: colors.primary }])} testID="publish-msg">{publishMsg}</Text> : null}
            </>
          )}
        </View>
      ) : null}
    </Card>
  );
}

function RemoteRecipe({ recipe, open, imported, onToggle }: { recipe: RecipeFood; open: boolean; imported: boolean; onToggle: () => void }) {
  useUiLanguage();
  const colors = useColors();
  const calc = useMemo(() => {
    try { return calculateRecipe(recipe.recipe.ingredients, recipe.recipe.servings, recipe.recipe.yieldGrams); } catch { return null; }
  }, [recipe]);
  const p = calc?.perServing;
  return (
    <View style={logicalStyle([s.remote, { borderColor: colors.border, backgroundColor: colors.background }])}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onToggle} style={logicalStyle(s.remoteHead)} testID={`remote-recipe-${recipe.id}`}>
        <Feather name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.mutedForeground} />
        <View style={logicalStyle({ flex: 1, alignItems: 'flex-end', gap: 2 })}>
          <Text style={logicalStyle([shared.ingName, { color: colors.foreground }])}>{recipe.name}{imported ? tx(' · منسوخة') : ''}</Text>
          {p ? (
            <Text style={logicalStyle([shared.meta, { color: colors.mutedForeground }])}>
              {recipe.recipe.servings} {tx(' حصة · للحصة ')}{r1(p.calories)} {tx(' سعرة · ب ')}{r1(p.protein)} {tx(' · ك ')}{r1(p.carbs)} {tx(' · د ')}{r1(p.fat)} {tx(' غ')}</Text>
          ) : null}
        </View>
      </Pressable>
      {open ? (
        <View style={logicalStyle({ gap: 4 })}>
          {recipe.recipe.notes ? <Text style={logicalStyle([shared.meta, { color: colors.foreground }])}>{recipe.recipe.notes}</Text> : null}
          <Text style={logicalStyle([shared.meta, { color: colors.mutedForeground }])}>{tx('الوزن بعد التحضير ')}{recipe.recipe.yieldGrams} {tx(' غ')}</Text>
          {recipe.recipe.ingredients.map((i) => (
            <Text key={i.id} style={logicalStyle([shared.meta, { color: colors.foreground }])}>
              {i.food.name} · {i.amount} {i.food.nutritionBasis === '100ml' ? tx('مل') : tx('غ')}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  card: { gap: 12 },
  head: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  icon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  section: { gap: 10 },
  title: { fontSize: 15, fontWeight: '800', textAlign: 'right' },
  status: { borderRadius: 12, padding: 10, gap: 4, alignItems: 'flex-end' },
  consent: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 9 },
  box: { width: 19, height: 19, borderWidth: 1.5, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  remote: { borderWidth: 1, borderRadius: 12, padding: 10, gap: 8 },
  remoteHead: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
});
