(() => {
  "use strict";
  const API_ORIGIN = "https://wspolna-nadzieja.onrender.com";
  const nativeFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    let url = "";
    if (typeof input === "string") url = input;
    else if (input instanceof URL) url = input.href;
    else if (input && typeof input.url === "string") url = input.url;
    if (!url.startsWith("/api/")) return nativeFetch(input, init);
    const absoluteUrl = API_ORIGIN + url;
    if (typeof Request !== "undefined" && input instanceof Request) {
      return nativeFetch(new Request(absoluteUrl, input), init);
    }
    return nativeFetch(absoluteUrl, init);
  };
})();
