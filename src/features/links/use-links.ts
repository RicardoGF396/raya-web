import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { ApiBody, ApiData } from '@/lib/api-types';

/** Capture links as Normis manages them (sprint 3B). */

export type AccessLink = ApiData<'/api/v1/access-links', 'get'>[number];
export type CreateAccessLinkInput = ApiBody<'/api/v1/access-links', 'post'>;
export type CreatedAccessLink = ApiData<'/api/v1/access-links', 'post'>;

export const accessLinksQuery = () =>
  queryOptions({
    queryKey: ['access-links'],
    queryFn: () => apiFetch<AccessLink[]>('/access-links'),
  });

export function useAccessLinks() {
  return useQuery(accessLinksQuery());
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
    mutationFn: (id: string) =>
      apiFetch<AccessLink>(`/access-links/${id}/deactivate`, { method: 'POST' }),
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

/// A link's address again, for an active link stored encrypted. Fetched when asked for, never
/// kept in the cache afterwards: it is a key to the site, not data to hold on to.
export function useAccessLinkToken(id: string | null) {
  return useQuery({
    queryKey: ['access-links', id, 'token'],
    queryFn: () => apiFetch<{ token: string }>(`/access-links/${id}/token`),
    enabled: id !== null,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}

/// A new address for the link; the old one stops working at once.
export function useRegenerateAccessLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<CreatedAccessLink>(`/access-links/${id}/regenerate`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['access-links'] }),
  });
}
