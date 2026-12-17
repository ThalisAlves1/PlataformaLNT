# Trilha LNT Anual — React

## Executar no VS Code

```bash
npm install
npm run dev
```

## Gerar a versão de produção

```bash
npm run build
```

O projeto utiliza React, Vite e Supabase para autenticação e dados da plataforma.

## Alteração e redefinição de senhas

- Em **Alterar senha**, usuários e administradores informam a senha atual e definem uma nova.
- Em **Esqueci minha senha**, na opção **Usuário** da tela de login, o usuário solicita por e-mail um link para definir uma nova senha.
- No painel administrativo, **Redefinir senha de usuário** localiza uma conta de usuário pelo e-mail cadastrado e permite definir uma nova senha para ela.

### Ativação da recuperação por e-mail

No Supabase, adicione a URL `https://SEU_SITE/login?recuperar=1` em **Authentication → URL Configuration → Redirect URLs**. Para enviar links aos usuários da plataforma, configure um SMTP próprio em **Authentication**, caso o projeto ainda use o serviço de e-mail padrão. [Configuração de URLs](https://supabase.com/docs/guides/auth/redirect-urls) · [Configuração de SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

### Publicação da redefinição administrativa

1. Execute [a migração de busca de contas](supabase/migrations/20261217_add_password_reset_account_lookup.sql) no SQL Editor.
2. Com a CLI autenticada e na raiz do projeto, publique a função com `supabase functions deploy manage-user-password --project-ref SEU_PROJECT_REF`.
3. Gere o site com `npm run build` e publique o conteúdo de `dist/` na hospedagem da plataforma.
