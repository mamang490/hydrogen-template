import type { ActionFunctionArgs } from '@remix-run/node';
import { json } from '@remix-run/node';
import { createWhatsAppService } from '~/lib/whatsapp';
import type { WhatsAppWebhookPayload } from '~/types/whatsapp';

// Environment variables (you should set these in your .env file)
const WHATSAPP_ACCESS_TOKEN = process.env.WHATSAPP_ACCESS_TOKEN as string;
const WHATSAPP_PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID as string;
const WHATSAPP_VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN as string;

if (!WHATSAPP_ACCESS_TOKEN || !WHATSAPP_PHONE_NUMBER_ID || !WHATSAPP_VERIFY_TOKEN) {
  throw new Error('Missing required WhatsApp environment variables');
}

const whatsAppService = createWhatsAppService(WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID);

/**
 * GET handler for webhook verification
 * WhatsApp sends a GET request to verify the webhook URL
 */
export async function loader({ request }: ActionFunctionArgs) {
  const url = new URL(request.url);
  const mode = url.searchParams.get('hub.mode');
  const token = url.searchParams.get('hub.verify_token');
  const challenge = url.searchParams.get('hub.challenge');

  // Check if a token and mode were sent
  if (mode && token) {
    // Check the mode and token sent are correct
    if (mode === 'subscribe' && whatsAppService.verifyWebhookToken(token, WHATSAPP_VERIFY_TOKEN)) {
      // Respond with 200 OK and challenge token from the request
      return new Response(challenge, {
        status: 200,
        headers: {
          'Content-Type': 'text/plain',
        },
      });
    } else {
      // Respond with '403 Forbidden' if verify tokens do not match
      return new Response('Forbidden', { status: 403 });
    }
  }

  return new Response('Bad Request', { status: 400 });
}

/**
 * POST handler for incoming webhook messages
 * WhatsApp sends a POST request when a message is received
 */
export async function action({ request }: ActionFunctionArgs) {
  try {
    const payload: WhatsAppWebhookPayload = await request.json();

    // Process the webhook payload
    whatsAppService.processWebhookPayload(payload);

    // Respond with 200 OK to acknowledge receipt
    return json({ status: 'success' }, { status: 200 });
  } catch (error) {
    console.error('Error processing WhatsApp webhook:', error);
    return json({ error: 'Internal server error' }, { status: 500 });
  }
}