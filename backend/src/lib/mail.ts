// Envoi d'emails par l'API web de Brevo (Render bloque le SMTP en offre gratuite).
// Sans BREVO_API_KEY et MAIL_FROM, rien n'est envoyé et le site fonctionne normalement.

export const SITE_URL = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '')

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

export interface Mail {
  to: string
  subject: string
  title: string
  intro: string
  // Récapitulatif : [libellé, valeur], les valeurs vides sont ignorées
  rows: [string, string | null | undefined][]
  note?: string | null
  button: { label: string; path: string }
}

// Les messageries ne lisent que du HTML simple, avec les styles sur chaque élément
export function render({ title, intro, rows, note, button }: Mail) {
  const url = `${SITE_URL}${button.path}`
  const filled = rows.filter((r): r is [string, string] => !!r[1])
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;background:#FDF6F0;font-family:Helvetica,Arial,sans-serif;color:#211E1C">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px">
<tr><td style="padding:28px 28px 0;font-family:Georgia,serif;font-size:28px">Zuri</td></tr>
<tr><td style="padding:20px 28px 0;font-size:22px;font-weight:bold">${escape(title)}</td></tr>
<tr><td style="padding:10px 28px 0;font-size:16px;line-height:1.5">${escape(intro)}</td></tr>
<tr><td style="padding:20px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FDF6F0;border-radius:12px;padding:8px 16px">
${filled.map(([label, value]) => `<tr><td style="padding:7px 12px 7px 0;font-size:14px;color:#645D58;vertical-align:top;white-space:nowrap">${escape(label)}</td><td style="padding:7px 0;font-size:15px;font-weight:bold">${escape(value).replace(/\n/g, '<br>')}</td></tr>`).join('\n')}
</table></td></tr>
${note ? `<tr><td style="padding:16px 28px 0;font-size:15px;line-height:1.5">${escape(note)}</td></tr>` : ''}
<tr><td style="padding:24px 28px 28px"><a href="${escape(url)}" style="display:inline-block;background:#211E1C;color:#ffffff;text-decoration:none;font-size:16px;font-weight:bold;padding:14px 24px;border-radius:12px">${escape(button.label)}</a></td></tr>
<tr><td style="padding:16px 28px 24px;border-top:1px solid #E7E3DF;font-size:12px;line-height:1.5;color:#645D58">Email automatique envoyé par Zuri, merci de ne pas y répondre. Pour échanger, utilisez la messagerie du site.</td></tr>
</table></td></tr></table></body></html>`
  const text = [title, intro, filled.map(([l, v]) => `${l} : ${v}`).join('\n'), note, `${button.label} : ${url}`]
    .filter(Boolean).join('\n\n')
  return { html, text }
}

export async function sendMail(mail: Mail) {
  const { BREVO_API_KEY, MAIL_FROM } = process.env
  if (!BREVO_API_KEY || !MAIL_FROM) return
  const { html, text } = render(mail)
  const res = await fetch(process.env.BREVO_API_URL || 'https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'Zuri', email: MAIL_FROM },
      to: [{ email: mail.to }],
      subject: mail.subject,
      htmlContent: html,
      textContent: text,
    }),
    signal: AbortSignal.timeout(15_000),
  })
  // Le motif donné par Brevo suffit au diagnostic ; l'adresse de la personne n'est pas écrite dans les journaux
  if (!res.ok) throw new Error(`Brevo ${res.status} : ${(await res.text()).slice(0, 300)}`)
}
