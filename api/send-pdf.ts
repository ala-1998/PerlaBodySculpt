import type { IncomingMessage, ServerResponse } from 'node:http';

type JsonResponse = ServerResponse & {
  status: (code: number) => JsonResponse;
  json: (body: unknown) => JsonResponse;
};

type SendPdfBody = {
  pdfBase64: string;
  name: string;
  phone: string;
  procedure: string;
};

type VercelRequest = IncomingMessage & {
  body?: unknown;
};

const maxPdfBytes = 3 * 1024 * 1024;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseBody(value: unknown): SendPdfBody | null {
  if (!isRecord(value)) return null;
  const { pdfBase64, name, phone, procedure } = value;
  if (
    typeof pdfBase64 !== 'string'
    || typeof name !== 'string'
    || typeof phone !== 'string'
    || typeof procedure !== 'string'
    || !name.trim()
    || name.length > 160
    || phone.length > 40
    || procedure.length > 160
    || !/^[A-Za-z0-9+/]+={0,2}$/.test(pdfBase64)
  ) {
    return null;
  }
  return { pdfBase64, name: name.trim(), phone: phone.trim(), procedure: procedure.trim() };
}

export default async function handler(
  request: VercelRequest,
  response: JsonResponse,
) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    return response.status(405).json({ error: 'method_not_allowed' });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const recipient = process.env.MEDICAL_FORM_TO;
  const sender = process.env.MEDICAL_FORM_FROM;
  if (!apiKey || !recipient || !sender) {
    return response.status(503).json({ error: 'email_not_configured' });
  }

  const body = parseBody(request.body);
  if (!body) {
    return response.status(400).json({ error: 'invalid_request' });
  }

  const pdf = Buffer.from(body.pdfBase64, 'base64');
  if (
    pdf.length === 0
    || pdf.length > maxPdfBytes
    || pdf.toString('base64') !== body.pdfBase64
    || pdf.subarray(0, 5).toString('ascii') !== '%PDF-'
  ) {
    return response.status(400).json({ error: 'invalid_pdf' });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const delivery = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: sender,
        to: [recipient],
        subject: 'Fiche médicale préopératoire - Perla Body Sculpt',
        text: [
          'Une nouvelle fiche médicale préopératoire a été complétée.',
          '',
          `Nom : ${body.name}`,
          `Téléphone : ${body.phone || 'Non renseigné'}`,
          `Intervention souhaitée : ${body.procedure || 'Non renseignée'}`,
        ].join('\n'),
        attachments: [
          {
            filename: 'fiche-medicale-preoperatoire.pdf',
            content: body.pdfBase64,
          },
        ],
      }),
      signal: controller.signal,
    });

    if (!delivery.ok) {
      return response.status(502).json({ error: 'email_delivery_failed' });
    }
    return response.status(200).json({ sent: true });
  } catch {
    return response.status(502).json({ error: 'email_delivery_failed' });
  } finally {
    clearTimeout(timeout);
  }
}
