/* Local Android interface + remote API bridge. UI assets remain bundled in the APK. */
(() => {
  "use strict";
  const API_ORIGIN = "https://wspolna-nadzieja.onrender.com";
  const nativeFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    if (typeof input === "string" && input.startsWith("/api/")) {
      input = API_ORIGIN + input;
    } else if (input instanceof URL && input.origin === window.location.origin && input.pathname.startsWith("/api/")) {
      input = API_ORIGIN + input.pathname + input.search;
    }
    return nativeFetch(input, init);
  };
  window.NADZIEJA_API_ORIGIN = API_ORIGIN;
})();
