// Replaces the provider only in the regression test bundle; never calls AI.
export let responseContent = "";
let responseQueue: string[] = [];
export let callCount = 0;
export let lastRequest: unknown = null;
export function setResponse(value: unknown) {
  responseContent = JSON.stringify(value);
  responseQueue = [];
}
export function setResponses(values: unknown[]) {
  responseQueue = values.map(value => JSON.stringify(value));
}
export const openai = {
  chat: {
    completions: {
      async create(request: unknown) {
        callCount++;
        lastRequest = request;
        return { choices: [{ message: { content: responseQueue.shift() ?? responseContent } }] };
      },
    },
  },
};
