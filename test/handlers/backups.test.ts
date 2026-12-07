import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { testApp } from '../support/app.ts';

const statusFile = (finishedAt: string | null) => {
  const dir = mkdtempSync(join(tmpdir(), 'dialed-backup-'));
  const file = join(dir, 'last-run.json');
  if (finishedAt) writeFileSync(file, JSON.stringify({ finishedAt, ok: true }));
  return file;
};

const text = async (res: Response) => (await res.text()).replace(/&#39;/g, "'");

describe('backup status on Settings', () => {
  it('says nothing when backups are not set up', async () => {
    const { request } = await testApp();
    const page = await text(await request('/settings'));
    expect(page).not.toContain('Last backup');
  });

  it('shows when the last backup ran', async () => {
    const { request } = await testApp({
      env: { BACKUP_STATUS_FILE: statusFile('2026-12-06T08:17:00.000Z') },
    });
    const page = await text(await request('/settings'));
    expect(page).toContain('Today at 3:17 AM');
    expect(page).not.toContain('kx-banner--warning');
  });

  it('warns when the last backup is more than 36 hours old', async () => {
    const { request } = await testApp({
      env: { BACKUP_STATUS_FILE: statusFile('2026-12-03T08:17:00.000Z') },
    });
    const page = await text(await request('/settings'));
    expect(page).toContain('Your last backup was 3 days ago. Check the backup job on the server.');
  });

  it('warns when there is no record at all', async () => {
    const { request } = await testApp({ env: { BACKUP_STATUS_FILE: statusFile(null) } });
    const page = await text(await request('/settings'));
    expect(page).toContain("There's no record of a backup yet.");
  });
});
