import { BrandMark } from './LoginScreen'

export function SetupScreen() {
  return (
    <div className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl bg-white p-8 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
        <div className="flex items-center gap-3">
          <BrandMark className="size-12" />
          <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Configuração necessária
          </h1>
        </div>
        <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
          A aplicação ainda não está ligada ao Supabase. Crie um ficheiro{' '}
          <code className="rounded bg-slate-100 px-1 font-mono text-xs dark:bg-slate-800">.env.local</code>{' '}
          na raiz do projeto com as suas chaves <strong>públicas</strong> (publishable key):
        </p>
        <pre className="mt-4 overflow-x-auto rounded-lg bg-slate-100 p-4 text-xs leading-relaxed text-slate-700 dark:bg-slate-800 dark:text-slate-200">
{`VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_...`}
        </pre>
        <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
          Depois reinicie o servidor de desenvolvimento (<code>npm run dev</code>). Consulte o{' '}
          <code>README.md</code> para instruções completas.
        </p>
      </div>
    </div>
  )
}
