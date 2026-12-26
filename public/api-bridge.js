/* Local Android interface + remote API bridge. UI assets remain bundled in the APK. */
(() => {
  "use strict";
  const API_ORIGIN = "https://wspolna-nadzieja.onrender.com";
  const nativeFetch = window.fetch.bind(window);

  function rewriteRequest(input, init) {
    if (typeof input === "string" && input.startsWith("/api/")) {
      return { input: API_ORIGIN + input, init };
    }
    if (input instanceof URL && input.origin === window.location.origin && input.pathname.startsWith("/api/")) {
      return { input: API_ORIGIN + input.pathname + input.search, init };
    }
    if (typeof Request !== "undefined" && input instanceof Request) {
      const url = new URL(input.url);
      if (url.origin === window.location.origin && url.pathname.startsWith("/api/")) {
        const request = init ? new Request(input, init) : input;
        return { input: new Request(API_ORIGIN + url.pathname + url.search, request), init: undefined };
      }
    }
    return { input, init };
  }

  window.fetch = (input, init) => {
    const rewritten = rewriteRequest(input, init);
    return nativeFetch(rewritten.input, rewritten.init);
  };
  window.NADZIEJA_API_ORIGIN = API_ORIGIN;
})();
