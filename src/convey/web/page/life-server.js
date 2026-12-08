// The page's requests to the server: the setup, and the next generation for now.

// A failed request is turned into an Error carrying the server's own message when the
// answer is JSON with an "error", and a plain one otherwise. This covers the normal
// ways a request goes wrong (the server stopped, a refusal); it is not an adversarial
// setting, and it does not try to cover every possible answer.

/** Send a request and return its decoded JSON answer, or throw an Error saying why. */
async function request(path, body) {
  const options =
    body === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        };
  let response;
  try {
    response = await fetch(path, options);
  } catch {
    throw new Error("The server did not answer. Is convey-web still running?");
  }
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      answer.error ?? `The server answered with status ${response.status}.`,
    );
  }
  return answer;
}

// Return the limits of the page's settings and the palette's patterns.
export function fetchSetup() {
  return request("/api/setup");
}

// Return the next generation of the cells on a grid of the given size, as
// { cells, born_outside }.
export function fetchNextGeneration(width, height, cells) {
  return request("/api/next-generation", { width, height, cells });
}
