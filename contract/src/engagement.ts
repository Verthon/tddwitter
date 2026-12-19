import * as z from "zod/mini";

export const likeMetadataSchema = z.object({
  isLiked: z.boolean(),
  likeCount: z.int(),
});

export type LikeMetadata = z.infer<typeof likeMetadataSchema>;
