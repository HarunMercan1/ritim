// Supabase Edge Function: ritim-mcp
// Claude.ai özel bağlayıcısı için MCP sunucusu. JWT doğrulaması KAPALI deploy edilmeli:
//   npx supabase functions deploy ritim-mcp --no-verify-jwt
// Gerekli secret'lar:
//   RITIM_MCP_SECRET  -> bağlayıcı adresindeki gizli anahtar (uzun, rastgele)
//   RITIM_USER_ID     -> Supabase > Authentication > Users içindeki kullanıcı id'n
// SUPABASE_URL ve SUPABASE_SERVICE_ROLE_KEY Supabase tarafından otomatik verilir.
// Bağlayıcı adresi: https://<PROJE_REF>.supabase.co/functions/v1/ritim-mcp/<RITIM_MCP_SECRET>

import { createHandler } from './mcp.ts';

const handler = createHandler({
  secret: Deno.env.get('RITIM_MCP_SECRET') ?? '',
  userId: Deno.env.get('RITIM_USER_ID') ?? '',
  supabaseUrl: Deno.env.get('SUPABASE_URL') ?? '',
  serviceKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
});

Deno.serve(handler);
