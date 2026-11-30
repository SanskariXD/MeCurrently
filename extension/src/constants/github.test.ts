import { describe, expect, it } from 'vitest';

import { GITHUB_REPO, githubLatestDownloadUrl, githubRepoUrl } from './github';

describe('github constants', () => {
  it('exposes the expected repo slug', () => {
    expect(GITHUB_REPO).toBe('SanskariXD/MeCurrently');
  });

  it('builds latest-download URLs', () => {
    expect(githubLatestDownloadUrl('freemid-setup.exe')).toBe(
      'https://github.com/SanskariXD/MeCurrently/releases/latest/download/freemid-setup.exe',
    );
  });

  it('builds repo URLs with and without fragments', () => {
    expect(githubRepoUrl()).toBe('https://github.com/SanskariXD/MeCurrently');
    expect(githubRepoUrl('installation')).toBe(
      'https://github.com/SanskariXD/MeCurrently#installation',
    );
  });
});
