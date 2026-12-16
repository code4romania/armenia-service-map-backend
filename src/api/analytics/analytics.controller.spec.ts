import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AnalyticsController } from './analytics.controller.js';
import { IndicatorsQueryDto } from './dto/indicators-query.dto.js';
import { ROLES_KEY } from '../../common/decorators/roles.decorator.js';
import { Role } from '../../common/enums/role.enum.js';

describe('AnalyticsController indicators', () => {
  const getIndicators = { execute: jest.fn() };
  const exporter = { execute: jest.fn() };
  const unused = {} as never;
  const controller = new AnalyticsController(
    unused,
    unused,
    unused,
    unused,
    unused,
    unused,
    unused,
    unused,
    unused,
    unused,
    unused,
    getIndicators as never,
    exporter as never,
  );

  beforeEach(() => jest.clearAllMocks());

  it('is restricted to SUPER_ADMIN', () => {
    expect(Reflect.getMetadata(ROLES_KEY, AnalyticsController)).toEqual([
      Role.SUPER_ADMIN,
    ]);
  });

  it('returns the indicators for the requested period', async () => {
    getIndicators.execute.mockResolvedValue({ ok: true });
    const out = await controller.indicators({
      from: '2026-01-01',
      to: '2026-12-16',
    });
    expect(getIndicators.execute).toHaveBeenCalledWith({
      from: '2026-01-01',
      to: '2026-12-16',
    });
    expect(out).toEqual({ ok: true });
  });

  it('exports CSV with Content-Disposition', async () => {
    exporter.execute.mockResolvedValue({
      filename: 'indicators-2026-01-01-2026-12-16.csv',
      csv: 'a,b\r\n',
    });
    const res = { setHeader: jest.fn() };
    const out = await controller.indicatorsExport(
      { from: '2026-01-01', to: '2026-12-16' },
      res as never,
    );
    expect(exporter.execute).toHaveBeenCalledWith({
      from: '2026-01-01',
      to: '2026-12-16',
    });
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      'attachment; filename="indicators-2026-01-01-2026-12-16.csv"',
    );
    expect(out).toBe('a,b\r\n');
  });

  it('declares text/csv Content-Type on export', () => {
    const headers: unknown = Reflect.getMetadata(
      '__headers__',
      (AnalyticsController.prototype as unknown as Record<string, object>)[
        'indicatorsExport'
      ],
    );
    expect(headers).toEqual(
      expect.arrayContaining([
        { name: 'Content-Type', value: 'text/csv; charset=utf-8' },
      ]),
    );
  });

  it('routes indicators/export before indicators', () => {
    const methods = Object.getOwnPropertyNames(AnalyticsController.prototype);
    expect(methods.indexOf('indicatorsExport')).toBeLessThan(
      methods.indexOf('indicators'),
    );
    expect(
      Reflect.getMetadata(
        'path',
        (AnalyticsController.prototype as unknown as Record<string, object>)[
          'indicatorsExport'
        ],
      ),
    ).toBe('indicators/export');
  });
});

describe('IndicatorsQueryDto', () => {
  const errorsFor = async (plain: object) =>
    (await validate(plainToInstance(IndicatorsQueryDto, plain))).map(
      (e) => e.property,
    );

  it('accepts empty and valid dates', async () => {
    expect(await errorsFor({})).toEqual([]);
    expect(await errorsFor({ from: '2026-01-01', to: '2026-12-16' })).toEqual(
      [],
    );
  });

  it.each([
    '2026-13-01',
    '2026-02-30',
    '01.01.2026',
    '2026-01-01T00:00:00Z',
    'x',
  ])('rejects %s', async (from) => {
    expect(await errorsFor({ from })).toContain('from');
  });
});
