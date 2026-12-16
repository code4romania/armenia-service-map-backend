import { Logger } from '@nestjs/common';
import { RecordNeedViewUseCase } from './record-need-view.usecase';
import { NeedsService } from '../../modules/needs/needs.service';
import { DomainExceptionService } from '../../infrastructure/exceptions/domain-exception.service';

describe('RecordNeedViewUseCase', () => {
  afterEach(() => jest.restoreAllMocks());

  it('upserts the view: first view creates, later views bump lastViewedAt/viewCount', async () => {
    const upsert = jest.fn().mockResolvedValue({});
    const needs = new NeedsService(
      { needReportView: { upsert } } as never,
      new DomainExceptionService(),
      {} as never,
    );
    await new RecordNeedViewUseCase(needs).execute('n1', 'u1', 'o1');

    expect(upsert).toHaveBeenCalledTimes(1);
    const arg = (upsert.mock.calls as unknown[][])[0][0] as {
      where: unknown;
      create: Record<string, unknown>;
      update: Record<string, unknown>;
    };
    expect(arg.where).toEqual({
      needReportId_userId: { needReportId: 'n1', userId: 'u1' },
    });
    expect(arg.create).toEqual(
      expect.objectContaining({
        needReportId: 'n1',
        userId: 'u1',
        organisationId: 'o1',
      }),
    );
    expect(arg.create.firstViewedAt).toBeInstanceOf(Date);
    expect(arg.update).toEqual(
      expect.objectContaining({
        viewCount: { increment: 1 },
        lastViewedAt: expect.any(Date) as unknown,
      }),
    );
    expect(arg.update).not.toHaveProperty('firstViewedAt');
  });

  it('never throws when recording fails (logs a warning instead)', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const needs = {
      recordView: jest.fn().mockRejectedValue(new Error('db down')),
    };
    await expect(
      new RecordNeedViewUseCase(needs as never).execute('n1', 'u1', 'o1'),
    ).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('db down'));
  });
});
