import { describe, expect, it, vi } from 'vitest'
import { loadOrReload } from './chunks'

describe('loading a part on demand', () => {
  it('hands back what loaded', async () => {
    const reload = vi.fn()
    await expect(loadOrReload(() => Promise.resolve('part'), { navType: () => 'navigate', reload })).resolves.toBe('part')
    expect(reload).not.toHaveBeenCalled()
  })

  it('reloads the page once when a part fails to load', async () => {
    const reload = vi.fn()
    const result = loadOrReload(() => Promise.reject(new Error('gone')), { navType: () => 'navigate', reload })
    // It stays pending while the page reloads: neither loaded nor failed.
    const settled = await Promise.race([result.then(() => 'loaded', () => 'failed'), new Promise(r => setTimeout(() => r('pending'), 20))])
    expect(settled).toBe('pending')
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('passes the error on when the page was already reloaded', async () => {
    const reload = vi.fn()
    await expect(loadOrReload(() => Promise.reject(new Error('gone')), { navType: () => 'reload', reload })).rejects.toThrow('gone')
    expect(reload).not.toHaveBeenCalled()
  })
})
