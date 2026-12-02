import { OLA_COPYRIGHT_FILE_NAME, OLA_COPYRIGHT_NOTICE } from '../src/constants/legal';

interface EmittedAsset {
  type: 'asset';
  fileName: string;
  source: string;
}

interface BundleEntry {
  type: string;
  code?: string;
}

const banner = `/*!\n${OLA_COPYRIGHT_NOTICE.replaceAll('*/', '* /')}\n*/\n`;

export function olaCopyrightPlugin({ emitLicenseFile = true }: { emitLicenseFile?: boolean } = {}) {
  return {
    name: 'ola-copyright',
    apply: 'build' as const,
    enforce: 'post' as const,
    generateBundle(this: { emitFile(file: EmittedAsset): string }, _options: unknown, bundle: Record<string, BundleEntry>) {
      for (const entry of Object.values(bundle)) {
        if (entry.type === 'chunk' && entry.code != null) entry.code = banner + entry.code;
      }
      if (emitLicenseFile) this.emitFile({ type: 'asset', fileName: OLA_COPYRIGHT_FILE_NAME, source: `${OLA_COPYRIGHT_NOTICE}\n` });
    },
  };
}
