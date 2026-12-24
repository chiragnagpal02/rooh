import { notFound } from 'next/navigation'
import { isProduction } from '@/lib/account'
import TestTool from './test-tool'

export default function TestPage() {
  if (isProduction) notFound()
  return <TestTool />
}
