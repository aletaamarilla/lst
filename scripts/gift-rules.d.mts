export const GIFT_SITE: string;
export const GIFT_ORIGINS: Record<string, string>;
export function giftSlugProblem(value: unknown): string;
export function giftUrlProblem(value: string | null | undefined): string;
export function giftHref(value: string): string;
export type GiftRequest = {email: string; nombre: string; instagram: string; regalo: string; origen: string; novedades: boolean};
export function parseGiftRequest(body: unknown):
  | {ok: true; value: GiftRequest}
  | {ok: false; motivo: 'email' | 'regalo' | 'peticion'};
export function greetingName(nombre: unknown): string;
