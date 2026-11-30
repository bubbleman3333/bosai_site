import { z } from 'zod'

// zod 4 は高速化のため new Function を試す。CSP（script-src 'self'）で eval を禁止しているので使わせない
z.config({ jitless: true })
