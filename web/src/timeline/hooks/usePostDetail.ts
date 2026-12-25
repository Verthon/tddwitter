import { useQuery } from '@tanstack/react-query';
import { postDetailQuery } from '../queries/postDetailQuery';

export const usePostDetail = (id: string) => useQuery(postDetailQuery(id));
