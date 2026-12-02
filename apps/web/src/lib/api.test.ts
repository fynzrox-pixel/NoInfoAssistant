import { describe, it, expect } from 'vitest';
import { ApiError, getToken, setToken } from './api';

describe('api client', () => {
  it('manages auth token in localStorage', () => {
    setToken('test-token-123');
    expect(getToken()).toBe('test-token-123');
    expect(localStorage.getItem('noinfo_token')).toBe('test-token-123');
    setToken(null);
    expect(getToken()).toBeNull();
  });

  it('creates typed API errors', () => {
    const err = new ApiError(503, 'Search not configured', 'SEARCH_NOT_CONFIGURED');
    expect(err.status).toBe(503);
    expect(err.code).toBe('SEARCH_NOT_CONFIGURED');
  });
});
