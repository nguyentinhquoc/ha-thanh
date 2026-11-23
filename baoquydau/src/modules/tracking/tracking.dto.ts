import { z } from 'zod';

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => value || undefined);

/** Các trường TikTok mà landing.js gửi kèm (newEventId, tiktokFields) */
export const tiktokFieldsSchema = z.object({
  event_id: text(100),
  ttclid: text(500),
  ttp: text(500),
  user_agent: text(500),
  page: text(1000),
});

export const trackEventSchema = tiktokFieldsSchema.extend({
  event: z.enum(['ViewContent', 'Contact']),
});
export type TrackEventDto = z.infer<typeof trackEventSchema>;

export const trackContactSchema = tiktokFieldsSchema.extend({
  type: z.enum(['phone', 'zalo', 'messenger']),
  href: text(300),
  utm_source: text(100),
  utm_medium: text(100),
  utm_campaign: text(100),
});
export type TrackContactDto = z.infer<typeof trackContactSchema>;
