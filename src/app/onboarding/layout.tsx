import IdleGuard from '@/components/idle-guard'

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <IdleGuard />
    </>
  )
}
