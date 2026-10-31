// Replaces the provider only in the regression test bundle; never calls AI.
export let responseContent = "";
export let callCount = 0;
export function setResponse(value: unknown) {
  responseContent = JSON.stringify(value);
}
export const openai = {
  chat: {
    completions: {
      async create() {
        callCount++;
        return { choices: [{ message: { content: responseContent } }] };
      },
    },
  },
};
