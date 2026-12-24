const originalFetch = globalThis.fetch;

globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
  let body;
  let contentType = "application/json";

  if (url.hostname === "en.wikipedia.org") {
    body = JSON.stringify({ query: { pages: {
      "1": { pageid: 1, title: "Mock Wikipedia research", extract: "Kontrolowany opis z publicznego źródła testowego." }
    } } });
  } else if (url.hostname === "export.arxiv.org") {
    contentType = "application/atom+xml";
    body = `<?xml version="1.0"?><feed><entry><id>https://arxiv.org/abs/2601.12345</id><title>Mock arXiv research</title><summary>Kontrolowany abstrakt testowy.</summary><published>2026-01-01T00:00:00Z</published></entry></feed>`;
  } else if (url.hostname === "api.crossref.org") {
    body = JSON.stringify({ message: { items: [{
      title: ["Mock Crossref research"],
      abstract: "Kontrolowany abstrakt Crossref.",
      created: { "date-time": "2026-01-02T00:00:00Z" },
      URL: "https://example.org/crossref/mock-research"
    }] } });
  } else if (url.hostname === "api.openalex.org") {
    body = JSON.stringify({ results: [{
      title: "Mock OpenAlex research",
      abstract_inverted_index: { Kontrolowany: [0], abstrakt: [1], OpenAlex: [2] },
      publication_date: "2026-01-03",
      doi: "https://doi.org/10.0000/mock-openalex"
    }] });
  } else if (url.hostname === "www.ebi.ac.uk") {
    body = JSON.stringify({ resultList: { result: [{
      title: "Mock Europe PMC research",
      abstractText: "Kontrolowany abstrakt Europe PMC.",
      firstPublicationDate: "2026-01-04",
      doi: "10.0000/mock-epmc"
    }] } });
  } else if (url.hostname === "api.stackexchange.com") {
    body = JSON.stringify({ items: [{
      title: "Mock Stack Exchange research",
      body: "Kontrolowana odpowiedź testowa.",
      creation_date: 1767225600,
      last_activity_date: 1767312000,
      content_license: "CC BY-SA 4.0",
      score: 3,
      answer_count: 1,
      is_answered: true,
      link: "https://stackoverflow.com/questions/123456/mock-research"
    }] });
  } else {
    return originalFetch(input, init);
  }

  return new Response(body, {
    status: 200,
    headers: { "content-type": contentType }
  });
};
