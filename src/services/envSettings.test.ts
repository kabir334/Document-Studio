import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadEnvVariables, saveEnvVariables } from './envSettings'

const store: Record<string, string> = {}

beforeEach(() => {
  Object.keys(store).forEach((k) => delete store[k])
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => {
      store[key] = value
    },
    removeItem: (key: string) => {
      delete store[key]
    },
  })
})

describe('envSettings', () => {
  it('saves and loads env variables from localStorage', () => {
    saveEnvVariables([
      { key: ' STUDIO_API_URL ', value: 'https://example.test' },
      { key: '', value: 'ignored' },
      { key: 'FEATURE_FLAG', value: 'on' },
    ])
    expect(loadEnvVariables()).toEqual([
      { key: 'STUDIO_API_URL', value: 'https://example.test' },
      { key: 'FEATURE_FLAG', value: 'on' },
    ])
  })
})
