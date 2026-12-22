let sources: Array<{ title: string; url: string; snippets: string[] }> = [];
export let productWebSearchCalls: Array<{ query: string; searchLanguage: string }> = [];

export function setProductWebSources(value: typeof sources) {
  sources = value;
  productWebSearchCalls = [];
}

export class ReplitConnectors {
  async proxy(_connector: string, path: string, options?: { signal?: AbortSignal }) {
    if (options?.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    const url = new URL(path, 'https://api.search.brave.com');
    productWebSearchCalls.push({
      query: url.searchParams.get('q') ?? '',
      searchLanguage: url.searchParams.get('search_lang') ?? '',
    });
    return new Response(JSON.stringify({ grounding: { generic: sources } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  createProxyFetch(connector: string) {
    return (path: string, options?: { signal?: AbortSignal }) => this.proxy(connector, path, options);
  }
}
