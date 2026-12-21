import { ExportNeedsCsvUseCase } from './export-needs-csv.usecase';
import { NeedStatus } from '../../common/enums/need-status.enum';

describe('ExportNeedsCsvUseCase', () => {
  const row = {
    id: 'n1',
    title: '',
    description: 'Need =food',
    fullName: 'Անի Պետրոսյան',
    contactMethod: 'phone',
    contactValue: '+37477000000',
    regionId: 'r1',
    status: 'IN_PROGRESS',
    assignedOrganisationId: 'o1',
    createdAt: new Date('2026-03-01T20:30:00.000Z'),
    updatedAt: new Date('2026-03-01T20:30:00.000Z'),
    region: { id: 'r1', name: 'Yerevan' },
    assignedOrganisation: { id: 'o1', name: 'Org "A"' },
    tags: [
      { needTag: { id: 't1', name: 'Food', slug: 'food' } },
      { needTag: { id: 't2', name: 'Housing', slug: 'housing' } },
    ],
  };

  it('exports one row per need with +04:00 timestamps and joined tags', async () => {
    const needsService = { findAll: jest.fn().mockResolvedValue([row]) };
    const uc = new ExportNeedsCsvUseCase(needsService as any);
    const { csv, filename } = await uc.execute({
      status: NeedStatus.IN_PROGRESS,
    });
    expect(needsService.findAll).toHaveBeenCalledWith({
      status: NeedStatus.IN_PROGRESS,
    });
    expect(filename).toMatch(/^needs-\d{4}-\d{2}-\d{2}\.csv$/);
    const lines = csv.slice(1).split('\r\n');
    expect(lines[0]).toBe(
      '"created_at","status","full_name","contact_method","contact_value","region","tags","description","assigned_organisation","followed_up_outside","id"',
    );
    expect(lines[1]).toBe(
      '"2026-03-02T00:30:00.000+04:00","In progress","Անի Պետրոսյան","phone","\'+37477000000","Yerevan","Food; Housing","Need =food","Org ""A""","no","n1"',
    );
  });

  it('leaves region, tags and organisation empty when missing', async () => {
    const bare = { ...row, region: null, assignedOrganisation: null, tags: [] };
    const needsService = { findAll: jest.fn().mockResolvedValue([bare]) };
    const { csv } = await new ExportNeedsCsvUseCase(
      needsService as any,
    ).execute({});
    expect(csv.slice(1).split('\r\n')[1]).toContain(
      '"phone","\'+37477000000","","","Need =food","","no","n1"',
    );
  });
});
