import type { paths } from '@/types/api';

/**
 * Reads request and response shapes out of the generated OpenAPI types, so a screen's types come
 * from the API rather than being written again by hand. When the API changes, `npm run api:types`
 * and the compiler point at every screen that has to follow.
 */

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
type Operation<P extends keyof paths, M extends Method> = NonNullable<paths[P][M]>;
type JsonContent<T> = T extends { content: { 'application/json': infer Body } } ? Body : never;
type SuccessResponse<O> = O extends { responses: { 200: infer R } }
  ? R
  : O extends { responses: { 201: infer R } }
    ? R
    : never;

/// What `{ data }` holds in the success response of an operation.
export type ApiData<P extends keyof paths, M extends Method> =
  JsonContent<SuccessResponse<Operation<P, M>>> extends { data: infer Data } ? Data : never;

/// The JSON body an operation takes.
export type ApiBody<P extends keyof paths, M extends Method> =
  Operation<P, M> extends { requestBody?: infer Body } ? JsonContent<NonNullable<Body>> : never;
