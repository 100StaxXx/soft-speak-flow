/** Opt in only the creation RPC. Never add custom headers to auth/Edge Functions:
 * their deployed browser CORS policies are independent of PostgREST. */
export function withCompanionProgressionHeader(baseFetch: typeof fetch, supabaseUrl: string): typeof fetch {
  const creationUrl = new URL("rest/v1/rpc/create_companion_if_not_exists", `${supabaseUrl.replace(/\/$/, "")}/`);
  return (input, init) => {
    const rawUrl = input instanceof Request ? input.url : String(input);
    const url = new URL(rawUrl);
    if (url.origin !== creationUrl.origin || url.pathname !== creationUrl.pathname) {
      return baseFetch(input, init);
    }
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    headers.set("x-cosmiq-progression-schema", "2");
    return baseFetch(input, { ...init, headers });
  };
}
