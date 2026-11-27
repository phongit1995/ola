import { OLA_COPYRIGHT_NOTICE } from '@ola/shared/constants';

const fs = jest.requireActual<{ readFileSync(file: string, encoding: 'utf-8'): string }>('fs');

const LICENSE_FILES = ['android/app/src/main/assets/LICENSE.txt', 'ios/OlaMobile/LICENSE.txt'];

function mobilePath(relative: string): string {
  const testPath = expect.getState().testPath ?? '';
  return testPath.replace(/src\/store\/__tests__\/[^/]+$/, relative);
}

describe('copyright notice', () => {
  it.each(LICENSE_FILES)('ships the same notice in %s', (relative) => {
    expect(fs.readFileSync(mobilePath(relative), 'utf-8')).toBe(`${OLA_COPYRIGHT_NOTICE}\n`);
  });
});
