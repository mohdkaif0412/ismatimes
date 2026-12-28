import {
  APIError,
  type CollectionAfterLoginHook,
  type CollectionBeforeLoginHook,
  type Endpoint,
  type PayloadRequest,
} from 'payload'

import { atLeast, roleOf } from '../access/roles'
import { audit } from '../lib/audit'
import { isAllowed } from '../lib/server/limit'
import { secondStep, WAIT_MINUTES } from '../lib/server/second-step'

const say = (message: string, data: object, status = 403) =>
  new APIError(message, status, data, true)

const WRONG = 'कोड सही नहीं है। ऐप में दिख रहा नया कोड लिखें।'
const WAIT = `कई बार गलत कोड लिखा गया। ${WAIT_MINUTES} मिनट बाद फिर कोशिश करें।`

/** Editors and admins must have it. Reporters and sub-editors may. */
export const needsSecondStep = (user: unknown) => atLeast(user as never, 'editor')

/**
 * Runs after the right password and before anybody gets access, at login and after a password
 * reset. Refusing here undoes everything, a new password too.
 */
export const askSecondStep: CollectionBeforeLoginHook = async ({ user, req }) => {
  // Our own scripts and tests on the server. A request from outside always has another value.
  if (req.payloadAPI === 'local') return
  // The very first account. Payload opens this address only while there is no account at all.
  if (/\/users\/first-register\/?$/.test(req.pathname ?? '')) return

  const steps = secondStep(req.payload)
  const id = user.id as number
  const { on, begun } = await steps.state(id)
  if (!on && !needsSecondStep(user)) return
  const given = (req.data as { code?: unknown } | undefined)?.code
  const code = typeof given === 'string' ? given.trim().slice(0, 40) : ''

  if (on) {
    if (!code) throw say('ऐप का कोड लिखें।', { step: 'code' })
    const result = await steps.check(id, code)
    if (result !== 'ok') throw say(result === 'wait' ? WAIT : WRONG, { step: 'code', result })
    return
  }
  // Also when an admin removed the old one while this person was typing a code.
  if (!code || !begun) {
    throw say('पहले दो कदम वाला लॉगिन चालू करें।', {
      step: 'setup',
      ...(await steps.begin(id, String(user.email))),
    })
  }
  const codes = await steps.confirm(id, code)
  if (typeof codes === 'string') {
    throw say(codes === 'wait' ? WAIT : WRONG, { step: 'setup', result: codes })
  }
  req.context.backupCodes = codes
  await audit(req, { action: 'second_step_on', collection: 'users', id, title: user.name })
}

/** Right after the setup the page shows the backup codes, once. */
export const giveBackupCodes: CollectionAfterLoginHook = ({ user, req }) =>
  req.context.backupCodes ? { ...user, backupCodes: req.context.backupCodes } : user

const answer = (data: object, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })

/** Every address here needs a login and, where something changes, a fresh code. */
const endpoint = (
  path: string,
  method: 'get' | 'post',
  work: (req: PayloadRequest, id: number, code: string) => Promise<Response>,
): Endpoint => ({
  path: `/second-step${path}`,
  method,
  handler: async (req) => {
    if (!roleOf(req.user)) throw say('पहले लॉगिन करें।', {}, 401)
    if (method === 'post' && !isAllowed('second-step', req.headers, 30, 15)) {
      throw say('बहुत ज़्यादा कोशिशें हुईं। थोड़ी देर बाद फिर कोशिश करें।', {}, 429)
    }
    const body = method === 'post' ? await req.json?.().catch(() => null) : null
    const code = typeof body?.code === 'string' ? body.code.trim().slice(0, 40) : ''
    return work(req, req.user!.id as number, code)
  },
})
const right = async (req: PayloadRequest, id: number, code: string) => {
  const result = await secondStep(req.payload).check(id, code)
  if (result !== 'ok') throw say(result === 'wait' ? WAIT : WRONG, { result })
}

export const secondStepEndpoints: Endpoint[] = [
  endpoint('', 'get', async (req, id) =>
    answer({
      ...(await secondStep(req.payload).state(id)),
      needed: needsSecondStep(req.user),
    }),
  ),
  endpoint('/begin', 'post', async (req, id) => {
    const steps = secondStep(req.payload)
    if ((await steps.state(id)).on) throw say('दो कदम वाला लॉगिन पहले से चालू है।', {}, 400)
    return answer(await steps.begin(id, String(req.user!.email)))
  }),
  endpoint('/confirm', 'post', async (req, id, code) => {
    const codes = await secondStep(req.payload).confirm(id, code)
    if (typeof codes === 'string') throw say(codes === 'wait' ? WAIT : WRONG, { result: codes })
    await audit(req, { action: 'second_step_on', collection: 'users', id, title: req.user!.name })
    return answer({ codes })
  }),
  endpoint('/codes', 'post', async (req, id, code) => {
    await right(req, id, code)
    return answer({ codes: await secondStep(req.payload).newCodes(id) })
  }),
  endpoint('/off', 'post', async (req, id, code) => {
    if (needsSecondStep(req.user)) {
      throw say('संपादक और एडमिन के लिए यह ज़रूरी है, इसलिए बंद नहीं हो सकता।', {}, 400)
    }
    await right(req, id, code)
    await secondStep(req.payload).clear(id, false)
    await audit(req, { action: 'second_step_off', collection: 'users', id, title: req.user!.name })
    return answer({ on: false })
  }),
  // For somebody who lost the phone and the backup codes. Another admin does it, never oneself:
  // a login that somebody left open must not be enough to switch it off.
  endpoint('/reset/:id', 'post', async (req, id) => {
    if (!atLeast(req.user, 'admin')) throw say('यह सिर्फ़ एडमिन कर सकते हैं।', {})
    const other = Number(req.routeParams?.id)
    if (other === id) throw say('अपने लिए नहीं: किसी दूसरे एडमिन से कहें।', {}, 400)
    const user = await req.payload.findByID({
      collection: 'users',
      id: other,
      depth: 0,
      disableErrors: true,
    })
    if (!user) throw say('यह यूज़र नहीं मिला।', {}, 404)
    await secondStep(req.payload).clear(other)
    await audit(req, { action: 'second_step_reset', collection: 'users', id: other, title: user.name }) // prettier-ignore
    return answer({ done: true })
  }),
]
