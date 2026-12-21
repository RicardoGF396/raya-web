import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { ApiBody, ApiData } from '@/lib/api-types';

/** Capture links as Normis manages them (sprint 3B). */

export type AccessLink = ApiData<'/api/v1/access-links', 'get'>[number];
export type CreateAccessLinkInput = ApiBody<'/api/v1/access-links', 'post'>;
export type CreatedAccessLink = ApiData<'/api/v1/access-links', 'post'>;

export function useAccessLinks() {
  return useQuery({ queryKey: ['access-links'], queryFn: () => apiFetch<AccessLink[]>('/access-links') });
}

export function useCreateAccessLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateAccessLinkInput) =>
      apiFetch<CreatedAccessLink>('/access-links', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['access-links'] }),
  });
}

export function useDeactivateAccessLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch<AccessLink>(`/access-links/${id}/deactivate`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['access-links'] }),
  });
}

/// The address a capture link opens. The token only ever lives in this URL and on the phone.
export function captureUrl(token: string, origin: string = window.location.origin): string {
  return `${origin}/c/${token}`;
}

/// A WhatsApp share that lets Normis pick the chat. Nothing is sent until she does.
export function whatsAppShareUrl(holderName: string, url: string): string {
  const text = `Hola ${holderName}, este es tu link para registrar la asistencia en obra con firma: ${url}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
