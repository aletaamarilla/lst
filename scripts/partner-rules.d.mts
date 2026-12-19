export type Topic = 'seguro' | 'internet' | 'neopreno' | 'surfskate';
export const TOPICS: Readonly<Record<Topic, {label: string; note: string; button: (name: string) => string}>>;
export function partnerIdProblem(value: unknown): string;
export function partnerUrlProblem(value: unknown): string;
export function partnerDiscountProblem(value: unknown): string;
export function partnerCodeProblem(value: unknown, linkDiscount: boolean): string;
