// Replaces the provider only in the regression test bundle; never calls AI.
export let responseContent = "";
export function setResponse(value: unknown) {
  responseContent = JSON.stringify(value);
}
export const openai = {
  chat: {
    completions: {
      async create() {
        return { choices: [{ message: { content: responseContent } }] };
      },
    },
  },
};
