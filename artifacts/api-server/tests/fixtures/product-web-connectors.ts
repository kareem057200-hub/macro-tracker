let sources: Array<{ title: string; url: string; snippets: string[] }> = [];

export function setProductWebSources(value: typeof sources) {
  sources = value;
}

export class ReplitConnectors {
  async proxy() {
    return new Response(JSON.stringify({ grounding: { generic: sources } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
