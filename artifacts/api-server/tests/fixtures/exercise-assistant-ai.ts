export const providerCalls: any[] = [];
let content = '';
let failure = false;
export function setAssistantResponse(value: unknown) { content = JSON.stringify(value); failure = false; providerCalls.length = 0; }
export function failAssistant() { failure = true; providerCalls.length = 0; }
export const openai = {
  chat: { completions: { async create(request: unknown) {
    providerCalls.push(request);
    if (failure) throw new Error('Test provider failure');
    return { choices: [{ message: { content } }] };
  } } },
};
