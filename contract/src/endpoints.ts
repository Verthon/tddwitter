import { accountSchema, loginRequestSchema, registerRequestSchema } from "./auth.js";
import { likeMetadataSchema } from "./engagement.js";
import type { Endpoint } from "./http.js";
import {
  createPostRequestSchema,
  postSchema,
  timelinePageSchema,
  timelineQuerySchema,
} from "./timeline.js";

export const endpoints = {
  register: {
    method: "POST",
    path: "/api/auth/register",
    request: registerRequestSchema,
    response: accountSchema,
  },
  login: {
    method: "POST",
    path: "/api/auth/login",
    request: loginRequestSchema,
    response: accountSchema,
  },
  logout: { method: "POST", path: "/api/auth/logout" },
  refresh: { method: "POST", path: "/api/auth/refresh" },
  me: { method: "GET", path: "/api/auth/me", response: accountSchema },
  currentUser: { method: "GET", path: "/api/auth/user", mockFirst: true },
  timeline: {
    method: "GET",
    path: "/api/timeline",
    mockFirst: true,
    query: timelineQuerySchema,
    response: timelinePageSchema,
  },
  postDetail: {
    method: "GET",
    path: "/api/timeline/:id",
    mockFirst: true,
    response: postSchema,
  },
  createPost: {
    method: "POST",
    path: "/api/posts",
    mockFirst: true,
    request: createPostRequestSchema,
    response: postSchema,
  },
  likeMetadata: {
    method: "GET",
    path: "/api/posts/:postId/like",
    mockFirst: true,
    response: likeMetadataSchema,
  },
  like: {
    method: "POST",
    path: "/api/posts/:postId/like",
    mockFirst: true,
    response: likeMetadataSchema,
  },
  unlike: {
    method: "DELETE",
    path: "/api/posts/:postId/like",
    mockFirst: true,
    response: likeMetadataSchema,
  },
} as const satisfies Record<string, Endpoint>;

export type EndpointName = keyof typeof endpoints;
