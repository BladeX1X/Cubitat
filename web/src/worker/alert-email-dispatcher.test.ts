import { describe, expect, it, vi } from 'vitest'
import { dispatchPendingAlertEmails } from './alert-email-dispatcher'

const env = {
  VITE_SUPABASE_URL: 'https://project.supabase.co',
  PHASE2_ENABLED: 'true',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-test',
  RESEND_API_KEY: 'resend-test',
  PUBLIC_SITE_URL: 'https://cubitat1-phase2-dev.pochiprats18.workers.dev',
  ALERT_EMAIL_FROM: 'Cubitat DEV <onboarding@resend.dev>',
}

describe('dispatchPendingAlertEmails', () => {
  it('does not access the network when Phase 2 is disabled', async () => {
    const fetchFn = vi.fn()
    await expect(dispatchPendingAlertEmails({ ...env, PHASE2_ENABLED: 'false' }, fetchFn)).resolves.toEqual({
      scanned: 0,
      sent: 0,
      failed: 0,
    })
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('does not access the network when server-only secrets are unavailable', async () => {
    const fetchFn = vi.fn()
    await expect(dispatchPendingAlertEmails({ VITE_SUPABASE_URL: env.VITE_SUPABASE_URL }, fetchFn)).resolves.toEqual({
      scanned: 0,
      sent: 0,
      failed: 0,
    })
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('does not claim notifications when the public site URL is unavailable', async () => {
    const fetchFn = vi.fn()
    await expect(dispatchPendingAlertEmails({ ...env, PUBLIC_SITE_URL: undefined }, fetchFn)).resolves.toEqual({
      scanned: 0,
      sent: 0,
      failed: 0,
    })
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('does not claim notifications when the sender is unavailable', async () => {
    const fetchFn = vi.fn()
    await expect(dispatchPendingAlertEmails({ ...env, ALERT_EMAIL_FROM: undefined }, fetchFn)).resolves.toEqual({
      scanned: 0,
      sent: 0,
      failed: 0,
    })
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('sends a pending alert and marks it as sent', async () => {
    const fetchFn = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([{
        id: 'notification-1', user_id: 'user-1', title: 'Nueva casa', message: '<segura>', action_path: '/propiedad/property-1', email_attempts: 1,
      }]), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: 'user-1', email: 'qa@example.com', verification_status: 'verified' }]), { status: 200 }))
      .mockResolvedValueOnce(new Response('{}', { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))

    await expect(dispatchPendingAlertEmails(env, fetchFn)).resolves.toEqual({ scanned: 1, sent: 1, failed: 0 })
    const resendRequest = fetchFn.mock.calls[2]
    expect(resendRequest[0]).toBe('https://api.resend.com/emails')
    expect(resendRequest[1]?.headers).toMatchObject({
      'Idempotency-Key': 'cubitat-alert/notification-1',
    })
    expect(String(resendRequest[1]?.body)).toContain('&lt;segura&gt;')
    expect(String(resendRequest[1]?.body)).toContain('https://cubitat1-phase2-dev.pochiprats18.workers.dev/propiedad/property-1')
    expect(String(fetchFn.mock.calls[3][1]?.body)).toContain('"email_delivery_status":"sent"')
  })

  it('does not send an alert email when the recipient is not verified', async () => {
    const fetchFn = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([{
        id: 'notification-unverified', user_id: 'user-unverified', title: 'Nueva casa', message: 'Coincide', email_attempts: 1,
      }]), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: 'user-unverified', email: 'qa@example.com', verification_status: 'pending' }]), { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))

    await expect(dispatchPendingAlertEmails(env, fetchFn)).resolves.toEqual({ scanned: 1, sent: 0, failed: 0 })
    expect(fetchFn).toHaveBeenCalledTimes(3)
    expect(String(fetchFn.mock.calls[2][1]?.body)).toContain('"email_delivery_status":"not_applicable"')
  })

  it('uses the DEV provider, sender and public URL when configured', async () => {
    const fetchFn = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([{
        id: 'notification-dev', user_id: 'user-dev', title: 'Nueva casa', message: 'Disponible', action_path: null, email_attempts: 1,
      }]), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: 'user-dev', email: 'qa@example.com', verification_status: 'verified' }]), { status: 200 }))
      .mockResolvedValueOnce(new Response('{}', { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))

    await dispatchPendingAlertEmails({
      ...env,
      ALERT_EMAIL_PROVIDER_URL: 'http://127.0.0.1:8788/emails',
      ALERT_EMAIL_FROM: 'Cubitat DEV <onboarding@resend.dev>',
      PUBLIC_SITE_URL: 'http://localhost:5173',
    }, fetchFn)

    expect(fetchFn.mock.calls[2][0]).toBe('http://127.0.0.1:8788/emails')
    const providerBody = String(fetchFn.mock.calls[2][1]?.body)
    expect(providerBody).toContain('"from":"Cubitat DEV <onboarding@resend.dev>"')
    expect(providerBody).toContain('http://localhost:5173/resultados')
  })

  it('returns an empty summary when Supabase is unavailable instead of rejecting the cron', async () => {
    const fetchFn = vi.fn().mockRejectedValueOnce(new Error('network unavailable'))

    await expect(dispatchPendingAlertEmails(env, fetchFn)).resolves.toEqual({
      scanned: 0,
      sent: 0,
      failed: 0,
    })
  })

  it('releases claimed notifications when the verified-profile lookup is denied', async () => {
    const fetchFn = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([{
        id: 'notification-claimed', user_id: 'user-1', title: 'Nueva casa', message: 'Coincide', action_path: null, email_attempts: 1,
      }]), { status: 200 }))
      .mockResolvedValueOnce(new Response('{}', { status: 403 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))

    await expect(dispatchPendingAlertEmails(env, fetchFn)).resolves.toEqual({ scanned: 1, sent: 0, failed: 0 })
    expect(fetchFn).toHaveBeenCalledTimes(3)
    expect(String(fetchFn.mock.calls[2][1]?.body)).toContain('"email_delivery_status":"pending"')
  })

  it('records a terminal failure on the third attempt without returning sensitive data', async () => {
    const fetchFn = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([{
        id: 'notification-1', user_id: 'user-1', title: 'Alerta', message: 'Mensaje', action_path: null, email_attempts: 3,
      }]), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: 'user-1', email: 'private@example.com', verification_status: 'verified' }]), { status: 200 }))
      .mockResolvedValueOnce(new Response('provider secret body', { status: 500 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))

    const result = await dispatchPendingAlertEmails(env, fetchFn)
    expect(result).toEqual({ scanned: 1, sent: 0, failed: 1 })
    expect(JSON.stringify(result)).not.toContain('private@example.com')
    expect(JSON.stringify(result)).not.toContain('provider secret body')
    expect(String(fetchFn.mock.calls[3][1]?.body)).toContain('"email_delivery_status":"failed"')
  })
})
