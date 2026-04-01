import { logger } from "./logger";

type SendWhatsappTextInput = {
  to: string;
  body: string;
};

export type SendWhatsappTextResult = {
  ok: boolean;
  messageId?: string;
  provider: "meta" | "fallback";
  error?: string;
};

export async function sendWhatsappText(
  input: SendWhatsappTextInput
): Promise<SendWhatsappTextResult> {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN || "";
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID || "";
  const apiVersion = process.env.WHATSAPP_API_VERSION || "v22.0";

  if (!accessToken || !phoneNumberId) {
    logger.debug("WhatsApp credentials missing, using fallback mode");
    return {
      ok: true,
      provider: "fallback",
      error: "Meta credentials missing, reply stored only",
    };
  }

  try {
    const response = await fetch(
      `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: input.to,
          type: "text",
          text: {
            body: input.body,
          },
        }),
      }
    );

    const json: any = await response.json().catch(() => ({}));

    if (!response.ok) {
      return {
        ok: false,
        provider: "meta",
        error: json?.error?.message || `Meta send failed: ${response.status}`,
      };
    }

    return {
      ok: true,
      provider: "meta",
      messageId: json?.messages?.[0]?.id,
    };
  } catch (error) {
    return {
      ok: false,
      provider: "meta",
      error: error instanceof Error ? error.message : "Meta send failed",
    };
  }
}
