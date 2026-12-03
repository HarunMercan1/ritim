// Supabase Edge Function: ritim-mcp
// Claude.ai özel bağlayıcısı için MCP sunucusu. JWT doğrulaması KAPALI deploy edilmeli:
//   npx supabase functions deploy ritim-mcp --no-verify-jwt
// Gerekli secret'lar:
//   RITIM_MCP_SECRET_SHA256 -> bağlayıcı adresindeki gizli anahtarın SHA-256 özeti (hex)
//   (ya da RITIM_MCP_SECRET -> anahtarın kendisi)
//   RITIM_USER_ID     -> Supabase > Authentication > Users içindeki kullanıcı id'n
// SUPABASE_URL ve SUPABASE_SERVICE_ROLE_KEY Supabase tarafından otomatik verilir.
// Bağlayıcı adresi: https://<PROJE_REF>.supabase.co/functions/v1/ritim-mcp/<gizli anahtar>

import { createHandler } from './mcp.ts';

const handler = createHandler({
  secret: Deno.env.get('RITIM_MCP_SECRET') ?? '',
  secretHash: Deno.env.get('RITIM_MCP_SECRET_SHA256') ?? '',
  userId: Deno.env.get('RITIM_USER_ID') ?? '',
  supabaseUrl: Deno.env.get('SUPABASE_URL') ?? '',
  serviceKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
});

Deno.serve(handler);
