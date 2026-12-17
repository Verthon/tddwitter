import type {
  LoginRequest,
  LoginResponse,
  MeResponse,
  RegisterRequest,
  RegisterResponse,
} from '@tddwitter/contract/auth';
import { endpoints } from '@tddwitter/contract/endpoints';
import type { UserResponse } from '../types';

export const fetchMe = async (): Promise<MeResponse> => {
  const response = await fetch(endpoints.me.path, {
    method: endpoints.me.method,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error('Unauthorized');
    }
    throw new Error(`Failed to fetch auth status: ${response.statusText}`);
  }

  return endpoints.me.response.parse(await response.json());
};

export const fetchUser = async (): Promise<UserResponse> => {
  const response = await fetch(endpoints.currentUser.path, {
    method: endpoints.currentUser.method,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch user: ${response.statusText}`);
  }

  return response.json();
};

export const register = async (
  data: RegisterRequest,
): Promise<RegisterResponse> => {
  const response = await fetch(endpoints.register.path, {
    method: endpoints.register.method,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    throw new Error(`Failed to register: ${response.statusText}`);
  }

  return endpoints.register.response.parse(await response.json());
};

export const INVALID_CREDENTIALS = 'InvalidCredentials';

export const login = async (data: LoginRequest): Promise<LoginResponse> => {
  const response = await fetch(endpoints.login.path, {
    method: endpoints.login.method,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error(INVALID_CREDENTIALS);
    }
    throw new Error(`Failed to login: ${response.statusText}`);
  }

  return endpoints.login.response.parse(await response.json());
};
