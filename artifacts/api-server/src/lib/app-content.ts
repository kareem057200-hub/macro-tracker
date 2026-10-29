export const emptyAppContent = {
  revision: 0, enabled: false, title: "", message: "", playPromoCode: "",
};

export function contentValidationError(content: typeof emptyAppContent): string | null {
  if (content.enabled && (!content.title.trim() || !content.message.trim())) {
    return "أدخل عنوانًا ورسالة قبل النشر.";
  }
  if (content.playPromoCode && !/^[A-Za-z0-9-]+$/.test(content.playPromoCode)) {
    return "رمز Google Play يجب أن يحتوي على حروف إنجليزية وأرقام وشرطات فقط.";
  }
  return null;
}

export function publicAppContent(content: typeof emptyAppContent) {
  // Draft content and disabled promotional codes must never reach public clients.
  return content.enabled ? content : { ...emptyAppContent, revision: content.revision };
}
