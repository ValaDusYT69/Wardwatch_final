import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
export async function createClient(options: { throwOnCookieWriteError?: boolean } = {}) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase public environment variables are not configured.");
  const store = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (items) => {
        try {
          items.forEach(({ name, value, options: cookieOptions }) => store.set(name, value, cookieOptions));
        } catch {
          if (options.throwOnCookieWriteError) throw new Error("Supabase session cookie write failed.");
          // Server Components cannot mutate cookies; the proxy refreshes sessions there.
        }
      },
    },
  });
}
