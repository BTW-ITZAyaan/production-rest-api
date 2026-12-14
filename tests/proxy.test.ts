jest.mock('../src/config/database', () => ({ prisma: {} }));
jest.mock('../src/utils/logger', () => ({
  logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn(), http: jest.fn(), debug: jest.fn() },
}));

process.env.JWT_SECRET = 'test-secret';

async function trustProxySetting(value?: string): Promise<unknown> {
  let setting: unknown;
  await jest.isolateModulesAsync(async () => {
    if (value === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = value;
    setting = (await import('../src/app')).default.get('trust proxy');
  });
  delete process.env.TRUST_PROXY;
  return setting;
}

it('trusts the proxy only when TRUST_PROXY is set', async () => {
  expect(await trustProxySetting()).toBeFalsy();
  expect(await trustProxySetting('1')).toBe(1);
});
