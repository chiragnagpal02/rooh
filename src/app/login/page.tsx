import LoginForm from './login-form'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string; error?: string }>
}) {
  const { reason, error } = await searchParams
  const notice =
    reason === 'idle' ? 'We signed you out after 15 minutes without activity, to keep your archive private.'
      : error === 'auth_failed' ? 'That link has expired or was already used. Please request a new one.'
        : ''
  return <LoginForm notice={notice} />
}
