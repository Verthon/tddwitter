import * as z from "zod/mini";

export const postSchema = z.object({
  id: z.string(),
  avatar: z.string(),
  username: z.string(),
  content: z.string(),
  timestamp: z.string(),
});

export const timelineQuerySchema = z.object({
  cursor: z.optional(z.string()),
});

export const timelinePageSchema = z.object({
  items: z.array(postSchema),
  nextCursor: z.nullable(z.string()),
});

export const createPostRequestSchema = z.object({
  content: z.string(),
});

export type Post = z.infer<typeof postSchema>;
export type TimelineQuery = z.infer<typeof timelineQuerySchema>;
export type TimelinePage = z.infer<typeof timelinePageSchema>;
export type CreatePostRequest = z.infer<typeof createPostRequestSchema>;
