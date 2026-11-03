const PUBLIC_DB_ERROR =
  "Products are temporarily unavailable. Please try again later.";

const DEV_DB_ERROR =
  "Data can't be fetched, the Supabase database could be down, check it at https://supabase.com/dashboard/project/vpluwkxgsrniktwwjpmp";

// Shown when a Supabase request fails. Running locally adds the dashboard link.
export const DB_ERROR = import.meta.env.DEV ? DEV_DB_ERROR : PUBLIC_DB_ERROR;
