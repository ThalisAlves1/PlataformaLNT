import { createClient } from 'npm:@supabase/supabase-js@2.119.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(data: object, status = 200) {
  return Response.json(data, { status, headers: { ...corsHeaders, 'Cache-Control': 'no-store' } })
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders })
  if (request.method !== 'POST') return json({ error: 'Método inválido.' }, 405)

  const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1]
  if (!token) return json({ error: 'Entre novamente para gerenciar senhas.' }, 401)

  const url = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !serviceKey) return json({ error: 'O serviço de redefinição está indisponível.' }, 503)

  const client = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  try {
    const { data: { user }, error: authError } = await client.auth.getUser(token)
    if (authError || !user) return json({ error: 'Entre novamente para gerenciar senhas.' }, 401)

    const { data: profile, error: roleError } = await client.from('profiles').select('role').eq('id', user.id).maybeSingle()
    if (roleError) return json({ error: 'Não foi possível verificar o acesso.' }, 503)
    if (profile?.role !== 'admin') return json({ error: 'Apenas administradores podem redefinir senhas de usuários.' }, 403)

    const body = await request.json().catch(() => null)
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ error: 'Informe o e-mail da conta.' }, 400)
    }
    if (body.action !== 'lookup' && body.action !== 'reset') {
      return json({ error: 'Operação inválida.' }, 400)
    }

    const { data: accounts, error: lookupError } = await client.rpc('find_password_reset_account', {
      account_email: email,
    })
    if (lookupError) return json({ error: 'Não foi possível buscar a conta. Tente novamente.' }, 503)
    if (accounts.length !== 1) return json({ error: 'Nenhuma conta de usuário foi encontrada com esse e-mail.' }, 404)

    const account = accounts[0]
    if (body.action === 'lookup') return json(account)

    if (body.accountId !== account.id) {
      return json({ error: 'Os dados da conta mudaram. Faça uma nova busca.' }, 409)
    }
    const password = body.password
    if (typeof password !== 'string' || password.trim().length < 8 || new TextEncoder().encode(password).length > 72) {
      return json({ error: 'Use pelo menos 8 caracteres e até 72 bytes na nova senha.' }, 400)
    }

    const { error: resetError } = await client.auth.admin.updateUserById(account.id, { password })
    if (resetError?.code === 'weak_password') {
      return json({ error: 'A nova senha não atende às regras de segurança. Escolha outra.' }, 400)
    }
    if (resetError) return json({ error: 'Não foi possível redefinir a senha. Tente novamente.' }, 502)

    console.info('Senha redefinida por administrador', { adminId: user.id, accountId: account.id })
    return json({ success: true })
  } catch {
    return json({ error: 'Não foi possível processar a solicitação. Tente novamente.' }, 500)
  }
})
