export type AuthorizationStatus =
  | 'pending'
  | 'error'
  | 'authenticated'
  | 'unauthenticated';

export interface UserResponse {
  id: string;
  userName: string;
  profileDescription: string;
  avatarUrl?: string;
}
