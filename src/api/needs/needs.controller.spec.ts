import 'reflect-metadata';
import { NeedsController } from './needs.controller.js';
import { ROLES_KEY } from '../../common/decorators/roles.decorator.js';
import { Role } from '../../common/enums/role.enum.js';
import { NeedStatus } from '../../common/enums/need-status.enum.js';

describe('NeedsController export', () => {
  const exporter = { execute: jest.fn() };
  const unused = {} as never;
  const controller = new NeedsController(
    unused,
    unused,
    unused,
    unused,
    unused,
    unused,
    unused,
    unused,
    exporter as never,
  );

  beforeEach(() => jest.clearAllMocks());

  it('is restricted to SUPER_ADMIN', () => {
    expect(Reflect.getMetadata(ROLES_KEY, NeedsController)).toEqual([
      Role.SUPER_ADMIN,
    ]);
  });

  it('passes the list filters, drops pagination, sets Content-Disposition', async () => {
    exporter.execute.mockResolvedValue({
      filename: 'needs-2026-12-14.csv',
      csv: 'a,b\r\n',
    });
    const res = { setHeader: jest.fn() };
    const out = await controller.export(
      {
        page: 3,
        perPage: 10,
        sortBy: 'createdAt',
        sortOrder: 'asc',
        search: 'food',
        status: NeedStatus.NEW,
        startDate: '2026-12-01',
      } as never,
      res as never,
    );
    expect(exporter.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        search: 'food',
        status: NeedStatus.NEW,
        startDate: '2026-12-01',
      }),
    );
    const filters = (exporter.execute.mock.calls as unknown[][])[0][0];
    expect(filters).not.toHaveProperty('page', 3);
    expect(filters).not.toHaveProperty('perPage', 10);
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      'attachment; filename="needs-2026-12-14.csv"',
    );
    expect(out).toBe('a,b\r\n');
  });

  it('declares text/csv Content-Type', () => {
    const headers: unknown = Reflect.getMetadata(
      '__headers__',
      (NeedsController.prototype as unknown as Record<string, object>)[
        'export'
      ],
    );
    expect(headers).toEqual(
      expect.arrayContaining([
        { name: 'Content-Type', value: 'text/csv; charset=utf-8' },
      ]),
    );
  });

  it('routes export before :id', () => {
    const methods = Object.getOwnPropertyNames(NeedsController.prototype);
    expect(methods.indexOf('export')).toBeLessThan(methods.indexOf('getOne'));
  });
});
