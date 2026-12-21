import { timingSafeEqual } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'

// 앱 인증 (2026-12-21~): nginx 앞단 Google 로그인 관문(oauth2-proxy)이 유일한 로그인.
// 관문은 통과한 요청에 X-Auth-Request-Email(Gmail)과 X-Gateway-Secret(공유 비밀)을 매 요청 덮어써서 넘긴다.
// 둘 다 맞는 요청만 통과 → 3003 포트가 노출되거나 nginx 설정이 빠져도 데이터 API가 열리지 않는다 (my-stock·my-health와 같은 규칙).
function passedGateway(request: NextRequest): boolean {
  const secret = process.env.GATEWAY_SHARED_SECRET ?? ''
  const got = request.headers.get('x-gateway-secret') ?? ''
  if (secret.length < 32 || got.length !== secret.length) return false
  if (!timingSafeEqual(Buffer.from(got), Buffer.from(secret))) return false
  const email = (request.headers.get('x-auth-request-email') ?? '').trim().toLowerCase()
  const allowed = (process.env.GATEWAY_ALLOWED_EMAILS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
  return email !== '' && allowed.includes(email)
}

export function proxy(request: NextRequest) {
  if (passedGateway(request)) return NextResponse.next()
  // 로컬 개발은 관문 없이 허용, 운영은 fail-closed
  if (process.env.NODE_ENV !== 'production') return NextResponse.next()
  return new NextResponse('Google 로그인 관문을 통해 접속하세요.', { status: 401 })
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
